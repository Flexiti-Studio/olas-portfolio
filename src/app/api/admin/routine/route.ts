import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma } from "@/lib/prisma";
import {
  createEmptyWeeklyRoutine,
  DEFAULT_VISION_BOARD_IMAGES,
  ROUTINE_DAYS,
  RoutineCustomOrderMap,
  RoutineHistoryMap,
  VisionBoardImage,
  WeeklyRoutineMap,
} from "@/lib/routine/routineData";

const SETTINGS_KEY = "admin_weekly_routine_v1";

function normalizeRoutine(raw: unknown): WeeklyRoutineMap {
  const base = createEmptyWeeklyRoutine();
  if (!raw || typeof raw !== "object") return base;
  const record = raw as Record<string, Partial<WeeklyRoutineMap[string]>>;
  for (const day of ROUTINE_DAYS) {
    const entry = record[day.id];
    if (entry && typeof entry === "object") {
      base[day.id] = {
        morning: Array.isArray(entry.morning) ? entry.morning : [],
        afternoon: Array.isArray(entry.afternoon) ? entry.afternoon : [],
        evening: Array.isArray(entry.evening) ? entry.evening : [],
      };
    }
  }
  return base;
}

function normalizeHistory(raw: unknown): RoutineHistoryMap {
  if (!raw || typeof raw !== "object") return {};
  const result: RoutineHistoryMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === "object") {
      const rec = v as { completed?: unknown; total?: unknown };
      result[k] = {
        completed: typeof rec.completed === "number" ? rec.completed : 0,
        total: typeof rec.total === "number" ? rec.total : 0,
      };
    }
  }
  return result;
}

function normalizeVisionBoard(raw: unknown): VisionBoardImage[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is VisionBoardImage =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as VisionBoardImage).id === "string" &&
      typeof (item as VisionBoardImage).url === "string"
  );
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const record = await prisma.setting.findUnique({
      where: { key: SETTINGS_KEY },
    });
    const val = (record?.value || {}) as Record<string, unknown>;
    const hasRootDays = "monday" in val;
    const routine = normalizeRoutine(hasRootDays ? val : val.routine);
    const history = normalizeHistory(hasRootDays ? {} : val.history);
    const rawVision = normalizeVisionBoard(hasRootDays ? [] : val.visionBoard);
    const visionBoard =
      rawVision.length > 0 ? rawVision : DEFAULT_VISION_BOARD_IMAGES;
    const customOrder: RoutineCustomOrderMap =
      !hasRootDays && val.customOrder && typeof val.customOrder === "object"
        ? (val.customOrder as RoutineCustomOrderMap)
        : {};

    return NextResponse.json({ routine, history, visionBoard, customOrder });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load routine";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      routine?: WeeklyRoutineMap;
      history?: RoutineHistoryMap;
      visionBoard?: VisionBoardImage[];
      customOrder?: RoutineCustomOrderMap;
    };

    const existing = await prisma.setting.findUnique({
      where: { key: SETTINGS_KEY },
    });
    const existingVal = (existing?.value || {}) as Record<string, unknown>;
    const hasRootDays = "monday" in existingVal;

    const routine =
      body.routine !== undefined
        ? normalizeRoutine(body.routine)
        : normalizeRoutine(hasRootDays ? existingVal : existingVal.routine);
    const history =
      body.history !== undefined
        ? normalizeHistory(body.history)
        : normalizeHistory(hasRootDays ? {} : existingVal.history);
    const visionBoard =
      body.visionBoard !== undefined
        ? normalizeVisionBoard(body.visionBoard)
        : normalizeVisionBoard(hasRootDays ? [] : existingVal.visionBoard);
    const customOrder: RoutineCustomOrderMap =
      body.customOrder !== undefined
        ? body.customOrder
        : !hasRootDays && existingVal.customOrder && typeof existingVal.customOrder === "object"
        ? (existingVal.customOrder as RoutineCustomOrderMap)
        : {};

    const payload = { routine, history, visionBoard, customOrder };

    await prisma.setting.upsert({
      where: { key: SETTINGS_KEY },
      update: { value: payload as unknown as object, updated_at: new Date() },
      create: { key: SETTINGS_KEY, value: payload as unknown as object },
    });

    return NextResponse.json(payload);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to save routine";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
