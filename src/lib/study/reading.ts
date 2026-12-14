/** Read time of a topic, worked out from the text on it and how hard that text is to read. Never stored. */

interface Section {
  type?: string;
  heading?: string;
  body?: string;
  description?: string;
  items?: unknown[];
  headers?: unknown[];
  rows?: unknown[];
  video_url?: string;
}
export interface LessonContent {
  introduction?: string;
  whyThisMatters?: string;
  sections?: Section[];
}
export interface ContentInfo {
  readSeconds: number;
  videos: number;
}

/** Words per minute for very hard and very easy text. Adults average about 240 on ordinary non-fiction. */
const SLOWEST_WPM = 140;
const FASTEST_WPM = 240;
const SECONDS_PER_CODE_LINE = 4;

function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  return Math.max(1, (w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").match(/[aeiouy]{1,2}/g) ?? []).length);
}

/** Seconds to read prose. Each entry is a paragraph, list item or table cell. */
function proseSeconds(texts: string[]): number {
  let words = 0;
  let sentences = 0;
  let syllableCount = 0;
  for (const text of texts) {
    const list = text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));
    if (!list.length) continue;
    words += list.length;
    sentences += Math.max(1, (text.match(/[.!?]+(?=\s|$)/g) ?? []).length);
    for (const w of list) syllableCount += syllables(w);
  }
  if (!words) return 0;
  // Flesch reading ease: about 100 = very easy, 0 = very hard.
  const ease = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllableCount / words);
  const share = Math.min(1, Math.max(0, ease / 70));
  return (words / (SLOWEST_WPM + share * (FASTEST_WPM - SLOWEST_WPM))) * 60;
}

const cache = new WeakMap<object, ContentInfo>();

/** What is on a topic's page right now. An empty topic has no read time. */
export function contentInfo(content?: LessonContent | null): ContentInfo {
  const sections = Array.isArray(content?.sections) ? content.sections : [];
  if (!content || !sections.length) return { readSeconds: 0, videos: 0 };
  const cached = cache.get(content);
  if (cached) return cached;

  let codeLines = 0;
  const prose: unknown[] = [content.introduction, content.whyThisMatters];
  for (const s of sections) {
    prose.push(s.heading, s.description, ...[s.items, s.headers, s.rows].flat(2));
    if (s.type === "code") codeLines += (s.body ?? "").split("\n").filter(line => line.trim()).length;
    else prose.push(s.body);
  }
  const info = {
    readSeconds: proseSeconds(prose.filter((t): t is string => typeof t === "string")) + codeLines * SECONDS_PER_CODE_LINE,
    videos: sections.filter(s => s.video_url).length,
  };
  cache.set(content, info);
  return info;
}

/** "8 min read", "1h 20m read" */
export function formatRead(seconds: number): string {
  if (seconds <= 0) return "0 min read";
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min read`;
  return `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""} read`;
}
