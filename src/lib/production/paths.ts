/**
 * Production hub: shared rules for asset kinds, statuses and zip paths.
 *
 * Paths mirror The Builder's Library Remotion project, so the exported zip can be
 * unzipped straight into the project root:
 *   videos/<slug>/script.md, sources.md, media.md, voiceover.md, youtube.md
 *   public/<slug>/img01-....jpg, vid01-....mp4, music.mp3, Voice Over/1. Hook.wav, sfx/...
 *
 * Stored paths keep the literal token `{slug}` so renaming a video's slug never
 * breaks them; it is replaced at export time. Safe to import on client and server.
 */

export const SLUG_TOKEN = "{slug}";

/**
 * The content's status: where it is in the pipeline. Shown on the campaign page
 * and set from any section with "Move content to …".
 */
export const PRODUCTION_STATUSES = [
  { id: "idea", label: "Idea" },
  { id: "script", label: "Scripting" },
  { id: "assets", label: "Assets" },
  { id: "voice", label: "Voice & audio" },
  { id: "ready", label: "Ready to build" },
  { id: "published", label: "Published" },
] as const;
export type StatusId = (typeof PRODUCTION_STATUSES)[number]["id"];

export function isStatusId(v: unknown): v is StatusId {
  return typeof v === "string" && PRODUCTION_STATUSES.some((s) => s.id === v);
}

/**
 * The sections of the content workspace, in sidebar order. Every section keeps
 * its own versions (one current). `group` is the sidebar heading, `status` the
 * pipeline step it belongs to, `doc` the markdown file its current version
 * writes into videos/<slug>/, `kinds` the asset kinds it holds.
 */
export const STAGES = [
  { id: "idea", label: "Idea", group: "Plan", status: "idea", doc: "idea.md", kinds: [] },
  { id: "script", label: "Scripting", group: "Plan", status: "script", doc: "script.md", kinds: [] },
  { id: "assets", label: "Images", group: "Visuals", status: "assets", doc: "media.md", kinds: ["image"] },
  { id: "video", label: "Video clips", group: "Visuals", status: "assets", doc: null, kinds: ["video"] },
  { id: "thumbnail", label: "Thumbnail art", group: "Visuals", status: "assets", doc: null, kinds: ["thumbnail"] },
  { id: "reference", label: "Style references", group: "Visuals", status: "assets", doc: null, kinds: ["reference"] },
  { id: "voice", label: "Voiceover", group: "Audio", status: "voice", doc: "voiceover.md", kinds: ["voiceover"] },
  { id: "music", label: "Background music", group: "Audio", status: "voice", doc: null, kinds: ["music"] },
  { id: "sfx", label: "Sound effects", group: "Audio", status: "voice", doc: null, kinds: ["sfx"] },
  { id: "document", label: "Documents", group: "Files", status: "assets", doc: null, kinds: ["document"] },
  { id: "other", label: "Other", group: "Files", status: "assets", doc: null, kinds: ["other"] },
  { id: "ready", label: "Ready to build", group: "Ship", status: "ready", doc: null, kinds: [] },
  { id: "published", label: "Published", group: "Ship", status: "published", doc: "youtube.md", kinds: [] },
] as const;
export type StageId = (typeof STAGES)[number]["id"];

export function isStageId(v: unknown): v is StageId {
  return typeof v === "string" && STAGES.some((s) => s.id === v);
}

/** The section whose versions hold assets of this kind. */
export function stageForKind(kind: string): StageId | undefined {
  return STAGES.find((s) => (s.kinds as readonly string[]).includes(kind))?.id;
}

/** The Builder's Library formula; new campaigns start with it and can change it. */
export const DEFAULT_SECTION_TEMPLATE = ["Hook", "Story", "Turning point", "Pattern", "Your move", "Outro"];

export interface ScriptSection {
  id: string;
  name: string;
  text: string;
}

export function newSectionId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** The current script as script.md: one `## Section` heading per section. */
export function scriptToMarkdown(title: string, sections: ScriptSection[]): string {
  return [`# ${title}`, "", ...sections.flatMap((s) => [`## ${s.name}`, "", s.text.trim(), ""])].join("\n");
}

/**
 * Voiceover take file name, the same shape the bl-voiceover flow uses:
 * "1. Hook (30 words, about 12 s).wav". The join script orders takes by the number.
 */
export function takeFileName(index: number, name: string, words: number, wordsPerMinute: number): string {
  const seconds = Math.max(1, Math.round((words / wordsPerMinute) * 60));
  return safeFileName(`${index + 1}. ${name} (${words} words, about ${seconds} s).wav`);
}

export const ASSET_KINDS = [
  { id: "image", label: "Images", hint: "Illustrations, photos (IMG01…)", accept: "image/*" },
  { id: "video", label: "Video clips", hint: "Stock, AI or archival clips (VID01…)", accept: "video/*" },
  { id: "voiceover", label: "Voiceover takes", hint: "One take per section: 1. Hook.wav, 2. Story.wav…", accept: "audio/*" },
  { id: "music", label: "Background music", hint: "Becomes public/<slug>/music.mp3", accept: "audio/*" },
  { id: "sfx", label: "Sound effects", hint: "Whooshes, stamps, paper tears", accept: "audio/*" },
  { id: "thumbnail", label: "Thumbnail art", hint: "Art for the YouTube thumbnail", accept: "image/*" },
  { id: "reference", label: "Style references", hint: "Watch-only clips, never rendered", accept: "*/*" },
  { id: "document", label: "Documents", hint: "PDFs, research notes, licences", accept: "*/*" },
  { id: "other", label: "Other", hint: "Anything else the video needs", accept: "*/*" },
] as const;
export type AssetKind = (typeof ASSET_KINDS)[number]["id"];

export function isAssetKind(v: unknown): v is AssetKind {
  return typeof v === "string" && ASSET_KINDS.some((k) => k.id === v);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Keep a file name usable on Windows, macOS and inside a zip. */
export function safeFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "");
  return cleaned || "file";
}

function extOf(name: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name);
  return m ? m[1].toLowerCase() : "";
}

/** Where a new asset of this kind goes, relative to the project root. */
export function defaultAssetPath(kind: AssetKind, fileName: string): string {
  const file = safeFileName(fileName);
  const s = SLUG_TOKEN;
  switch (kind) {
    case "voiceover":
      return `public/${s}/Voice Over/${file}`;
    case "music":
      return `public/${s}/music.${extOf(file) || "mp3"}`;
    case "sfx":
      return `public/${s}/sfx/${file}`;
    case "thumbnail":
      return `public/${s}/thumbnail/${file}`;
    case "reference":
      return `videos/${s}/reference/${file}`;
    case "document":
      return `videos/${s}/${file}`;
    case "image":
    case "video":
    case "other":
    default:
      return `public/${s}/${file}`;
  }
}

/**
 * Normalise a user-edited path: forward slashes, no leading slash, no `..` or
 * empty segments. Returns null when nothing usable is left.
 */
export function normalizeAssetPath(path: string): string | null {
  const parts = path
    .replace(/\\/g, "/")
    .split("/")
    .map((p) => p.trim())
    .filter((p) => p && p !== "." && p !== "..")
    .map((p) => (p === SLUG_TOKEN ? p : safeFileName(p)));
  return parts.length ? parts.join("/") : null;
}

export function resolveAssetPath(path: string, slug: string): string {
  return path.split(SLUG_TOKEN).join(slug);
}

export function countWords(text: string): number {
  // Ignore headings, comments, [C1]-style tags and table syntax so the count matches the narration.
  const body = text
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\[[^\]\n]*\]/g, " ") // citation / stage tags like [C2] or [On screen: …]
    .split("\n")
    .filter((l) => !/^\s*(#|\||>|-{3,})/.test(l))
    .join(" ");
  const words = body.match(/[A-Za-z0-9À-ɏ'’₦$%.,-]+/g) || [];
  return words.filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

export function formatBytes(n?: number | null): string {
  if (!n && n !== 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function errMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Split a pasted script.md into sections on its `## Heading` lines (the
 * bl-script format). Text before the first heading (title, metadata) is dropped.
 */
export function markdownToSections(markdown: string): ScriptSection[] {
  const sections: ScriptSection[] = [];
  let current: ScriptSection | null = null;
  for (const line of markdown.split(/\r?\n/)) {
    const h = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      current = { id: newSectionId(), name: h[1], text: "" };
      sections.push(current);
    } else if (current) {
      current.text += (current.text ? "\n" : "") + line;
    }
  }
  return sections.map((s) => ({ ...s, text: s.text.trim() }));
}
