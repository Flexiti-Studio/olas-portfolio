import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import {
  createTrainingNote,
  deleteTrainingNote,
  listTrainingNotes,
  trainingInputSchema,
  updateTrainingNote,
} from "@/lib/askBot/training";

function failure(error: unknown) {
  console.error("Ask Bot training error:", error);
  return NextResponse.json({ error: "Could not reach the training notes. Please try again." }, { status: 500 });
}

async function parseInput(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const input = trainingInputSchema.safeParse(body);
  return input.success
    ? { input: input.data }
    : { invalid: NextResponse.json({ error: input.error.issues[0].message }, { status: 400 }) };
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return NextResponse.json({ notes: await listTrainingNotes() });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { input, invalid } = await parseInput(req);
  if (invalid) return invalid;
  if (!input.answer) return NextResponse.json({ error: "Add what Ask Bot should know" }, { status: 400 });
  try {
    await createTrainingNote(input);
    return NextResponse.json({ notes: await listTrainingNotes() }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing note id" }, { status: 400 });
  const { input, invalid } = await parseInput(req);
  if (invalid) return invalid;
  if (!input.answer) return NextResponse.json({ error: "Add what Ask Bot should know" }, { status: 400 });
  try {
    if (!(await updateTrainingNote(id, input))) {
      return NextResponse.json({ error: "That note was already deleted" }, { status: 404 });
    }
    return NextResponse.json({ notes: await listTrainingNotes() });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing note id" }, { status: 400 });
  try {
    await deleteTrainingNote(id);
    return NextResponse.json({ notes: await listTrainingNotes() });
  } catch (error) {
    return failure(error);
  }
}
