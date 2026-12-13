"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { GraduationCap, HelpCircle, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import AdminUnlock from "@/components/admin/AdminUnlock";
import ConfirmDeleteDialog from "@/components/admin/ConfirmDeleteDialog";
import { DateSectionHeader, NumberBadge } from "@/components/admin/production/DateSection";
import type { TrainingNote } from "@/lib/askBot/training";
import { groupByDateNumbered } from "@/lib/production/dateGroups";

const ENDPOINT = "/api/admin/training";
const FIELD =
  "w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";
const ACTION =
  "inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-800 text-sm transition-colors cursor-pointer";
const PRIMARY =
  "px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors";

type Save = (input: { question: string; answer: string }) => Promise<boolean>;

function NoteForm({
  initial,
  submitLabel,
  onSave,
  onCancel,
}: {
  initial?: TrainingNote;
  submitLabel: string;
  onSave: Save;
  onCancel?: () => void;
}) {
  const [question, setQuestion] = useState(initial?.question ?? "");
  const [answer, setAnswer] = useState(initial?.answer ?? "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const saved = await onSave({ question, answer });
    setSaving(false);
    if (saved && !initial) {
      setQuestion("");
      setAnswer("");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input
        aria-label="Question or topic"
        value={question}
        maxLength={500}
        onChange={(e) => setQuestion(e.target.value)}
        placeholder="Question or topic, e.g. What is your notice period?"
        className={FIELD}
      />
      <textarea
        aria-label="What Ask Bot should know"
        rows={3}
        value={answer}
        maxLength={5000}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder="What Ask Bot should know. Write it the way you'd say it."
        className={`${FIELD} resize-y`}
      />
      <div className="flex gap-2">
        <button type="submit" disabled={saving || !question.trim() || !answer.trim()} className={PRIMARY}>
          {saving && <Loader2 size={15} className="animate-spin" />}
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default function TrainingView() {
  const [notes, setNotes] = useState<TrainingNote[] | null>(null);
  const [status, setStatus] = useState<"loading" | "locked" | "failed" | "ready">("loading");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<TrainingNote | null>(null);

  const request = useCallback(async (url: string, init?: RequestInit) => {
    try {
      const res = await fetch(url, init);
      if (res.status === 401) {
        setStatus("locked");
        return false;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setNotes(data.notes);
      setStatus("ready");
      return true;
    } catch (error) {
      toast.error((error instanceof Error && error.message) || "Something went wrong. Please try again.");
      setStatus((current) => (current === "loading" ? "failed" : current));
      return false;
    }
  }, []);

  useEffect(() => {
    void request(ENDPOINT);
  }, [request]);

  const send = (method: "POST" | "PUT", input: { question: string; answer: string }, id?: string) =>
    request(id ? `${ENDPOINT}?id=${encodeURIComponent(id)}` : ENDPOINT, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

  const addNote: Save = async (input) => {
    const saved = await send("POST", input);
    if (saved) toast.success("Ask Bot knows this now");
    return saved;
  };

  const updateNote = async (id: string, input: { question: string; answer: string }) => {
    const saved = await send("PUT", input, id);
    if (saved) {
      setEditingId(null);
      toast.success("Ask Bot knows this now");
    }
    return saved;
  };

  const removeNote = (note: TrainingNote) =>
    request(`${ENDPOINT}?id=${encodeURIComponent(note.id)}`, { method: "DELETE" });

  const pending = useMemo(
    () => groupByDateNumbered(notes?.filter((note) => !note.answer) ?? [], (note) => note.updatedAt),
    [notes]
  );
  const learned = useMemo(
    () => groupByDateNumbered(notes?.filter((note) => note.answer) ?? [], (note) => note.updatedAt),
    [notes]
  );
  const pendingCount = pending.reduce((sum, group) => sum + group.items.length, 0);
  const learnedCount = learned.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <div className="space-y-10">
      <header className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
          <GraduationCap size={22} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Training</h1>
          <p className="text-sm text-zinc-400">Teach Ask Bot and the CV generator what they don&apos;t know about you. They use your answers straight away.</p>
        </div>
      </header>

      {status === "locked" && (
        <AdminUnlock
          message="Enter your admin passcode to manage training."
          onUnlocked={() => {
            // Keep anything already typed: only reload when nothing was loaded yet.
            if (notes) setStatus("ready");
            else void request(ENDPOINT);
          }}
        />
      )}

      {status === "loading" && (
        <p className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 size={15} className="animate-spin" /> Loading training notes...
        </p>
      )}

      {status === "failed" && (
        <button type="button" onClick={() => void request(ENDPOINT)} className={PRIMARY}>
          Try again
        </button>
      )}

      {notes && (
        <>
          <section className="p-5 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Plus size={17} className="text-indigo-400" /> Teach something new
            </h2>
            <NoteForm submitLabel="Save" onSave={addNote} />
          </section>

          {pendingCount > 0 && (
            <section className="space-y-5">
              <h2 className="flex items-center gap-2 text-base font-semibold text-amber-300">
                <HelpCircle size={17} /> Needs your answer ({pendingCount})
              </h2>
              {pending.map((group) => (
                <div key={group.label} className="space-y-3">
                  <DateSectionHeader label={group.label} count={group.items.length} noun="question" />
                  {group.items.map(({ item: note, n }) => (
                    <article key={note.id} className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/25 space-y-3">
                      <NumberBadge n={n} />
                      <NoteForm initial={note} submitLabel="Teach" onSave={(input) => updateNote(note.id, input)} />
                      <button
                        type="button"
                        aria-label={`Dismiss: ${note.question}`}
                        onClick={() => void removeNote(note)}
                        className={`${ACTION} text-zinc-400 hover:text-rose-400`}
                      >
                        <Trash2 size={14} /> Dismiss
                      </button>
                    </article>
                  ))}
                </div>
              ))}
            </section>
          )}

          <section className="space-y-5">
            <h2 className="text-base font-semibold text-white">What it has learned ({learnedCount})</h2>
            {learnedCount === 0 && (
              <p className="p-5 rounded-2xl border border-dashed border-zinc-800 text-sm text-zinc-500">
                Nothing yet. Good first notes: salary range, notice period, why you build, and a paragraph you wrote yourself so answers sound like you.
              </p>
            )}
            {learned.map((group) => (
              <div key={group.label} className="space-y-3">
                <DateSectionHeader label={group.label} count={group.items.length} noun="note" />
                {group.items.map(({ item: note, n }) => (
                  <article key={note.id} className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
                    {editingId === note.id ? (
                      <NoteForm
                        initial={note}
                        submitLabel="Save changes"
                        onSave={(input) => updateNote(note.id, input)}
                        onCancel={() => setEditingId(null)}
                      />
                    ) : (
                      <>
                        <div className="flex items-start gap-3">
                          <NumberBadge n={n} />
                          <h3 className="min-w-0 text-sm font-semibold leading-6 text-white break-words">{note.question}</h3>
                        </div>
                        <p className="text-sm text-zinc-300 whitespace-pre-wrap break-words">{note.answer}</p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            aria-label={`Edit: ${note.question}`}
                            onClick={() => setEditingId(note.id)}
                            className={`${ACTION} text-zinc-300 hover:text-white`}
                          >
                            <Pencil size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete: ${note.question}`}
                            onClick={() => setNoteToDelete(note)}
                            className={`${ACTION} text-red-400 hover:border-red-500/40 hover:bg-red-500/10`}
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                ))}
              </div>
            ))}
          </section>
        </>
      )}

      {noteToDelete && (
        <ConfirmDeleteDialog
          title={<>Delete &ldquo;{noteToDelete.question}&rdquo;?</>}
          description="Ask Bot and the CV generator will forget it. You can't undo this."
          confirmLabel="Delete note"
          successMessage="Note deleted"
          onClose={() => setNoteToDelete(null)}
          onConfirm={async () => {
            if (!(await removeNote(noteToDelete))) throw new Error("Could not delete the note. Please try again.");
          }}
        />
      )}
    </div>
  );
}
