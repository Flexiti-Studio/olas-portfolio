import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { areTimesSet, timesSetKey } from "@/lib/study/timesSet";
import { estimateTopicTimes } from "@/lib/study/topicTimes";

export const maxDuration = 120;

/** Works out how long each topic of a course takes and saves it. Runs once per course; the times are fixed after that. */
export async function POST(_req: NextRequest, context: { params: Promise<{ courseId: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { courseId } = await context.params;
    if (await withPrismaRetry(() => areTimesSet(courseId))) {
      return NextResponse.json({ error: "The study times of this course are already set." }, { status: 409 });
    }
    const course = await withPrismaRetry(() =>
      prisma.course.findUnique({
        where: { id: courseId },
        select: {
          title: true,
          source_text: true,
          modules: {
            orderBy: { order: "asc" },
            select: { title: true, lessons: { orderBy: { order: "asc" }, select: { id: true, title: true } } },
          },
        },
      })
    );
    if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

    const times = await estimateTopicTimes({ title: course.title, sourceText: course.source_text ?? "", modules: course.modules });
    const estimatedDuration = `${Math.round(times.totalMinutes / 6) / 10} hours`;

    await withPrismaRetry(() =>
      prisma.$transaction([
        ...Object.entries(times.minutes).map(([id, estimated_minutes]) =>
          prisma.lesson.updateMany({ where: { id }, data: { estimated_minutes } })
        ),
        prisma.course.update({ where: { id: courseId }, data: { estimated_duration: estimatedDuration } }),
        prisma.setting.upsert({
          where: { key: timesSetKey(courseId) },
          update: {},
          create: { key: timesSetKey(courseId), value: { method: "sessions" } },
        }),
      ])
    );
    return NextResponse.json({ ...times, estimatedDuration });
  } catch (error) {
    console.error("Topic times error:", error);
    return NextResponse.json({ error: "Could not work out the topic times. Please try again." }, { status: 500 });
  }
}
