"use client";

import { useState } from "react";
import { Check, ChevronDown, Loader2, ListChecks, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { FormattedMathText } from "@/components/admin/interview-prep/FormattedMathText";
import type { MustKnow } from "@/lib/study/mustKnow";

interface Props {
  courseId: string;
  lessonId: string;
  mustKnow?: MustKnow;
  onChange: (lessonId: string, mustKnow: MustKnow) => void;
}

/** Questions you should be able to answer before leaving a topic. Use `key={lessonId}` so open answers reset. */
export default function MustKnowSection({ courseId, lessonId, mustKnow, onChange }: Props) {
  const [generating, setGenerating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const questions = mustKnow?.questions ?? [];
  const knownCount = questions.filter(q => q.known).length;
  const allKnown = questions.length > 0 && knownCount === questions.length;

  const send = async (method: "POST" | "PATCH", body: object) => {
    const res = await fetch(`/api/interview-prep/${courseId}/must-know`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId, ...body }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.mustKnow) throw new Error(data.error || "Something went wrong. Please try again.");
    onChange(lessonId, data.mustKnow);
  };

  const generate = async () => {
    setConfirming(false);
    setGenerating(true);
    try {
      await send("POST", {});
      setOpen({});
      toast.success("Must-know questions are ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not write the questions.");
    } finally {
      setGenerating(false);
    }
  };

  const setKnown = async (questionId: string, known: boolean) => {
    setSavingId(questionId);
    try {
      await send("PATCH", { questionId, known });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save that.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section aria-labelledby="must-know-heading" className="mt-10 p-5 md:p-6 bg-zinc-900/60 border border-indigo-900/50 rounded-2xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="must-know-heading" className="text-lg font-bold text-white flex items-center gap-2">
            <ListChecks size={18} className="text-indigo-400 shrink-0" /> Must know
          </h3>
          <p className="text-sm text-zinc-400 mt-1">
            {!questions.length
              ? "Questions you should be able to answer before you leave this topic."
              : allKnown
                ? "You can answer all of these. You're ready for the next topic."
                : "Answer each one out loud before you check it."}
          </p>
        </div>
        {questions.length > 0 && (
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${allKnown ? "text-emerald-300 border-emerald-700 bg-emerald-950/40" : "text-indigo-300 border-indigo-800 bg-indigo-950/40"}`}>
            {knownCount} of {questions.length} known
          </span>
        )}
      </div>

      {questions.length > 0 && (
        <ol className="mt-5 space-y-3">
          {questions.map((q, i) => (
            <li key={q.id} className={`rounded-xl border p-4 ${q.known ? "border-emerald-900/60 bg-emerald-950/15" : "border-zinc-800 bg-zinc-950/60"}`}>
              <p className="text-[15px] font-semibold text-zinc-100 leading-relaxed">
                <span className="text-zinc-500 mr-2">{i + 1}.</span>
                <FormattedMathText text={q.question} />
              </p>
              {open[q.id] && (
                <p className="mt-3 pl-3 border-l-2 border-indigo-700 text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
                  <FormattedMathText text={q.answer} />
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setOpen(o => ({ ...o, [q.id]: !o[q.id] }))}
                  aria-expanded={!!open[q.id]}
                  className="text-xs font-semibold px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center gap-1.5"
                >
                  <ChevronDown size={13} className={open[q.id] ? "rotate-180" : ""} /> {open[q.id] ? "Hide answer" : "Show answer"}
                </button>
                <button
                  onClick={() => setKnown(q.id, !q.known)}
                  disabled={savingId !== null || generating}
                  aria-pressed={q.known}
                  className={`text-xs font-semibold px-3 py-2 rounded-lg border flex items-center gap-1.5 disabled:opacity-60 ${q.known ? "bg-emerald-700 border-emerald-600 text-white" : "border-zinc-700 text-zinc-300 hover:border-emerald-600 hover:text-emerald-300"}`}
                >
                  {savingId === q.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  {q.known ? "I know this" : "Mark as known"}
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {mustKnow && !mustKnow.fromLesson && (
        <p className="mt-4 text-xs text-amber-300/90">
          This topic had no lesson text, so these came from the AI&apos;s general knowledge. Write new ones after you add your material.
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="text-xs text-zinc-300 mr-1">This replaces the questions above and your progress on them.</span>
            <button onClick={generate} className="text-xs font-bold px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white">
              Replace them
            </button>
            <button onClick={() => setConfirming(false)} className="text-xs font-semibold px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200">
              Keep them
            </button>
          </>
        ) : (
          <button
            onClick={() => (questions.length ? setConfirming(true) : generate())}
            disabled={generating}
            className={`text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-70 ${questions.length ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-200" : "bg-indigo-600 hover:bg-indigo-500 text-white"}`}
          >
            {generating ? <Loader2 size={14} className="animate-spin" /> : questions.length ? <RefreshCw size={14} /> : <Sparkles size={14} />}
            {generating ? "Writing questions..." : questions.length ? "Write new questions" : "Generate must-know questions"}
          </button>
        )}
      </div>
    </section>
  );
}
