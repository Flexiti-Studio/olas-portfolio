import { prisma } from "@/lib/prisma";

/** One settings row per course whose study times were calculated. Once it exists, the times stay fixed. */
const PREFIX = "study_times_set:";
export const timesSetKey = (courseId: string) => `${PREFIX}${courseId}`;

export async function coursesWithTimesSet(): Promise<Set<string>> {
  const rows = await prisma.setting.findMany({ where: { key: { startsWith: PREFIX } }, select: { key: true } });
  return new Set(rows.map(r => r.key.slice(PREFIX.length)));
}

export async function areTimesSet(courseId: string): Promise<boolean> {
  return (await prisma.setting.count({ where: { key: timesSetKey(courseId) } })) > 0;
}
