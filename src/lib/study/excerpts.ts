const CHUNK = 1500;

/**
 * Shortens long study material without only keeping the start.
 * With a topic: the parts that mention its words most. Without: parts spread evenly over the whole text.
 * Parts stay in their original order.
 */
export function pickExcerpts(text: string, limit: number, topic?: string): string {
  if (text.length <= limit) return text;

  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += CHUNK) chunks.push(text.slice(i, i + CHUNK));
  const room = Math.max(1, Math.floor(limit / (CHUNK + 7)));

  const words = [...new Set((topic ?? "").toLowerCase().match(/[\p{L}\p{N}+#]{3,}/gu) ?? [])];
  const scores = chunks.map(chunk => {
    const lower = chunk.toLowerCase();
    return words.reduce((sum, w) => sum + Math.min(lower.split(w).length - 1, 5), 0);
  });

  const order = chunks.map((_, i) => i);
  const picked = scores.some(s => s > 0)
    ? order.sort((a, b) => scores[b] - scores[a] || a - b).slice(0, room)
    : Array.from({ length: room }, (_, i) => Math.floor((i * chunks.length) / room));

  return picked.sort((a, b) => a - b).map(i => chunks[i]).join("\n[...]\n");
}
