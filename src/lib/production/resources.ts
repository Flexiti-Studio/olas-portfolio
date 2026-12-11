/**
 * Resources: the sources a content relies on (articles, books, reports…).
 * They become sources.md in the zip, matching the bl-script source list.
 */

export const RESOURCE_KINDS = ["article", "book", "video", "report", "website", "interview", "dataset", "other"] as const;
export const RESOURCE_STATUSES = [
  { id: "unverified", label: "Unverified" },
  { id: "verified", label: "Verified" },
  { id: "disputed", label: "Disputed" },
] as const;

export interface ResourceInput {
  title?: string;
  kind?: string;
  url?: string | null;
  author?: string | null;
  published?: string | null;
  claims?: string | null;
  section?: string | null;
  status?: string;
  notes?: string | null;
}

/** Validate a create (title required) or a partial update. */
export function resourceData(body: Record<string, unknown>, isCreate: boolean): { data: ResourceInput } | { error: string } {
  const data: ResourceInput = {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : undefined);

  const title = str(body.title);
  if (title) data.title = title.slice(0, 300);
  else if (isCreate) return { error: "Title is required" };

  const kind = str(body.kind);
  if (kind) data.kind = (RESOURCE_KINDS as readonly string[]).includes(kind) ? kind : "other";

  const status = str(body.status);
  if (status) {
    if (!RESOURCE_STATUSES.some((s) => s.id === status)) return { error: "Unknown status" };
    data.status = status;
  }

  if (body.url !== undefined) {
    const url = str(body.url) || null;
    if (url) {
      try {
        const u = new URL(url);
        if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
      } catch {
        return { error: "Link must be an http(s) URL" };
      }
    }
    data.url = url;
  }
  for (const key of ["author", "published", "claims", "section", "notes"] as const) {
    if (body[key] !== undefined) data[key] = str(body[key]) || null;
  }
  return { data };
}

interface ResourceRow {
  title: string;
  kind: string;
  url: string | null;
  author: string | null;
  published: string | null;
  claims: string | null;
  section: string | null;
  status: string;
  notes: string | null;
}

/** sources.md for the zip: one table, then notes per resource. */
export function resourcesToMarkdown(title: string, rows: ResourceRow[]): string {
  const esc = (s: string | null) => (s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  const lines = [
    `# Sources: ${title}`,
    "",
    "| # | Claims | Section | Source | Kind | Status |",
    "| --- | --- | --- | --- | --- | --- |",
    ...rows.map((r, i) => {
      const who = [r.author, r.published].filter(Boolean).join(", ");
      const src = `${r.url ? `[${esc(r.title)}](${r.url})` : esc(r.title)}${who ? ` (${esc(who)})` : ""}`;
      return `| ${i + 1} | ${esc(r.claims) || "—"} | ${esc(r.section) || "—"} | ${src} | ${r.kind} | ${r.status} |`;
    }),
    "",
  ];
  rows.forEach((r, i) => {
    if (r.notes?.trim()) lines.push(`## ${i + 1}. ${r.title}`, "", r.notes.trim(), "");
  });
  return lines.join("\n");
}
