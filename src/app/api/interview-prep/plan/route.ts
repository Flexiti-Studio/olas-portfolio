import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma, withPrismaRetry } from "@/lib/prisma";
import { parsePlan } from "@/lib/study/plan";

const KEY = "study_plan";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const row = await withPrismaRetry(() => prisma.setting.findUnique({ where: { key: KEY } }));
    return NextResponse.json({ plan: parsePlan(row?.value) });
  } catch (error) {
    console.error("Load study plan error:", error);
    return NextResponse.json({ error: "Could not load the study plan." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const plan = parsePlan(await req.json().catch(() => null));
  if (!plan) {
    return NextResponse.json({ error: "Pick a start date, at least one study day, and 15 minutes to 16 hours a day." }, { status: 400 });
  }

  try {
    const value = { ...plan };
    await withPrismaRetry(() =>
      prisma.setting.upsert({
        where: { key: KEY },
        update: { value, updated_at: new Date() },
        create: { key: KEY, value },
      })
    );
    return NextResponse.json({ plan });
  } catch (error) {
    console.error("Save study plan error:", error);
    return NextResponse.json({ error: "Could not save the study plan." }, { status: 500 });
  }
}
