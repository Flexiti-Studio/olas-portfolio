/**
 * Read the summary table of a Builder's Library media.md and turn each IMG/VID
 * row into an empty asset slot, so the hub shows what still has to be sourced.
 *
 * Expected row shape (from the bl-script skill):
 * | ID | Section · line it supports | File | Kind | Length | Source | Status |
 */
import { SLUG_TOKEN, normalizeAssetPath, type AssetKind } from "./paths";

export interface MediaSlot {
  code: string;
  kind: AssetKind;
  label: string;
  path: string;
  licence: string | null;
}

const cell = (s: string | undefined) => (s ?? "").replace(/`/g, "").trim();

export function parseMediaSlots(markdown: string): MediaSlot[] {
  const slots: MediaSlot[] = [];
  const seen = new Set<string>();

  for (const line of markdown.split(/\r?\n/)) {
    const m = /^\|\s*((?:IMG|VID)\d{1,3})\s*\|(.*)\|\s*$/i.exec(line.trim());
    if (!m) continue;
    const code = m[1].toUpperCase();
    if (seen.has(code)) continue;
    seen.add(code);

    const cols = m[2].split("|").map(cell);
    const [label, file, , , source] = cols;

    // public/<any-slug>/x.jpg -> public/{slug}/x.jpg, so a renamed slug still works.
    let path = file && /\.[a-z0-9]{2,5}$/i.test(file) ? file : "";
    path = path.replace(/^(public|videos)\/[^/]+\//, `$1/${SLUG_TOKEN}/`);
    const fallback = `public/${SLUG_TOKEN}/${code.toLowerCase()}${code.startsWith("VID") ? ".mp4" : ".jpg"}`;

    slots.push({
      code,
      kind: code.startsWith("VID") ? "video" : "image",
      label: label || code,
      path: normalizeAssetPath(path) ?? fallback,
      licence: source && source !== "—" ? source : null,
    });
  }
  return slots;
}
