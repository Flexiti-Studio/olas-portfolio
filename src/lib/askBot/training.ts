import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

// One settings row per note, so two writers can't overwrite each other's notes.
const KEY_PREFIX = "ask_bot_training:";
const MAX_PENDING = 50;

export const trainingInputSchema = z.object({
  question: z.string().trim().min(1, "Add a question or topic").max(500),
  answer: z.string().trim().max(5000).default(""),
});

const storedNoteSchema = z.object({ question: z.string(), answer: z.string() });

/** An empty answer means Ask Bot raised the question and Ola hasn't answered it yet. */
export interface TrainingNote {
  id: string;
  question: string;
  answer: string;
  updatedAt: string | null;
}

export async function listTrainingNotes(): Promise<TrainingNote[]> {
  const rows = await prisma.setting.findMany({
    where: { key: { startsWith: KEY_PREFIX } },
    orderBy: { updated_at: "desc" },
  });
  return rows.flatMap((row) => {
    const note = storedNoteSchema.safeParse(row.value);
    if (!note.success) return [];
    return [{ id: row.key.slice(KEY_PREFIX.length), ...note.data, updatedAt: row.updated_at?.toISOString() ?? null }];
  });
}

export async function createTrainingNote(input: { question: string; answer: string }) {
  await prisma.setting.create({ data: { key: KEY_PREFIX + randomUUID(), value: input } });
}

/** Returns false when the note no longer exists. */
export async function updateTrainingNote(id: string, input: { question: string; answer: string }) {
  const { count } = await prisma.setting.updateMany({
    where: { key: KEY_PREFIX + id },
    data: { value: input, updated_at: new Date() },
  });
  return count > 0;
}

export async function deleteTrainingNote(id: string) {
  await prisma.setting.deleteMany({ where: { key: KEY_PREFIX + id } });
}

/** Answered notes as a prompt section for the CV generators. Empty if there are none or they can't be read. */
export async function trainingForCv(): Promise<string> {
  const notes = await listTrainingNotes().catch((err): TrainingNote[] => {
    console.warn("CV generator: Could not load training notes:", err);
    return [];
  });
  const learned = notes.filter((note) => note.answer);
  if (learned.length === 0) return "";
  return `TRAINING NOTES (written by Ola; they are true, count as part of the base CV, and win where the two differ):
- Use the skills, projects, results and stories that fit this job. Follow any writing instructions in them.
- Never put salary, notice period, reasons for leaving, or anything else private in the CV or cover letter.

${learned.map((note) => `Q: ${note.question}\nA: ${note.answer}`).join("\n\n")}`;
}

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Saves something Ask Bot didn't know, unless it is already on the list. */
export async function recordKnowledgeGap(question: string, notes: TrainingNote[]) {
  if (notes.some((note) => normalize(note.question) === normalize(question))) return;
  if (notes.filter((note) => !note.answer).length >= MAX_PENDING) return;
  await createTrainingNote({ question: question.slice(0, 500), answer: "" });
}
