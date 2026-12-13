import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import { prisma } from "@/lib/prisma";

const SETTINGS_KEY = "admin_life_paths_v1";

export interface PathNote {
  id: string;
  content: string;
  createdAt: string;
}

export interface PathProgressState {
  currentLevelId: string;
  completedActions: Record<string, boolean>; // key: `${levelId}:${actionIndex}`
  notesByLevel: Record<string, PathNote[]>;
}

const DEFAULT_STATE: PathProgressState = {
  currentLevelId: "level-1",
  completedActions: {},
  notesByLevel: {},
};

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const record = await prisma.setting.findUnique({
      where: { key: SETTINGS_KEY },
    });

    if (!record || !record.value || typeof record.value !== "object") {
      return NextResponse.json(DEFAULT_STATE);
    }

    const val = record.value as Partial<PathProgressState>;
    return NextResponse.json({
      currentLevelId: val.currentLevelId || "level-1",
      completedActions: val.completedActions || {},
      notesByLevel: val.notesByLevel || {},
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load paths state";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = (await req.json()) as Partial<PathProgressState>;

    const existing = await prisma.setting.findUnique({
      where: { key: SETTINGS_KEY },
    });

    const current: PathProgressState =
      existing?.value && typeof existing.value === "object"
        ? {
            currentLevelId: (existing.value as Partial<PathProgressState>).currentLevelId || "level-1",
            completedActions: (existing.value as Partial<PathProgressState>).completedActions || {},
            notesByLevel: (existing.value as Partial<PathProgressState>).notesByLevel || {},
          }
        : { ...DEFAULT_STATE };

    const nextState: PathProgressState = {
      currentLevelId: body.currentLevelId ?? current.currentLevelId,
      completedActions: body.completedActions ?? current.completedActions,
      notesByLevel: body.notesByLevel ?? current.notesByLevel,
    };

    await prisma.setting.upsert({
      where: { key: SETTINGS_KEY },
      update: { value: nextState as unknown as object, updated_at: new Date() },
      create: { key: SETTINGS_KEY, value: nextState as unknown as object },
    });

    return NextResponse.json(nextState);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to save paths state";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

