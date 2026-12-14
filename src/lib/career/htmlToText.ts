const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
  "&amp;": "&",
};

/** PDFs print text as it is, so tags must go and entities such as &amp; must become real characters. */
export function htmlToText(html: string): string {
  return html
    .replace(/<[^>]*>?/g, "")
    .replace(/&(?:lt|gt|quot|#39|nbsp|amp);/g, (entity) => ENTITIES[entity]);
}

/** Splits a cover letter into paragraphs, keeping single line breaks inside them. */
export function letterParagraphs(html: string): string[] {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .split(/\n\s*\n/)
    .map((block) => htmlToText(block).trim())
    .filter(Boolean);
}
