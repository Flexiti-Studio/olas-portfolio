/** Turns model output into text that can be pasted into an application form as it is. */
export function toPlainText(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, label, url) => (label === url ? url : `${label} (${url})`))
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/^(\s*)[*•]\s+/gm, "$1- ")
    .replace(/(\d)\s*[–—]\s*(?=\d)/g, "$1-")
    .replace(/\s*—\s*/g, ", ")
    .replace(/ – /g, ", ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
