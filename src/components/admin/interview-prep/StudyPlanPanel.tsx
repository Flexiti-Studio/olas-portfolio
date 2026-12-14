"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, ChevronRight, Loader2, RefreshCw, Settings2 } from "lucide-react";
import { toast } from "sonner";
import {
  ASSUMED_HOURS_PER_WEEK, DEFAULT_DAYS, buildSchedule, courseLength, daysBetween, formatDay, formatMinutes, toDateKey,
  type HoursSource, type PlanBasis, type PlanCourse, type Schedule, type StudyPlan,
} from "@/lib/study/plan";

interface Props {
  /** Line-up courses, in order */
  courses: PlanCourse[];
  plan: StudyPlan | null;
  schedule: Schedule | null;
  onSaved: (plan: StudyPlan) => void;
  /** Called after study times were set */
  onTimesChanged: () => Promise<void>;
}

const WEEK = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]] as const;
const SOURCE_LABEL: Record<HoursSource, string> = {
  manual: "set by you",
  course: "stated by the course",
  "course-assumed": `guess based on ${ASSUMED_HOURS_PER_WEEK}h a week`,
  topics: "from topic times",
};
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export default function StudyPlanPanel({ courses, plan, schedule, onSaved, onTimesChanged }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<StudyPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  // Study times are worked out once per course, so only courses without them are left to do.
  const todo = courses.filter(c => {
    if (c.times_set) return false;
    const done = new Set(c.progress?.completed_lessons ?? []);
    return (c.modules ?? []).some(m => (m.lessons ?? []).some(l => !done.has(l.id)));
  });

  const setStudyTimes = async () => {
    let finished = 0;
    let failed = 0;
    const queue = [...todo];
    setProgress(`0 of ${todo.length}`);
    const worker = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const ok = await fetch(`/api/interview-prep/${c.id}/topic-times`, { method: "POST" }).then(r => r.ok, () => false);
        if (!ok) failed++;
        setProgress(`${++finished} of ${todo.length}`);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    await onTimesChanged().catch(() => { });
    setProgress(null);
    if (failed) toast.error(`${failed} of ${todo.length} courses could not be calculated. Please try again.`);
    else toast.success("Study times are set");
  };

  const studyTimesButton = (todo.length > 0 || progress !== null) && (
    <button
      onClick={setStudyTimes}
      disabled={progress !== null}
      title="Gives each topic 1 to 3 sessions of 2 hours, once, by how much it covers"
      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 flex items-center gap-1.5 disabled:opacity-70"
    >
      {progress !== null ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
      {progress !== null ? `Calculating ${progress}` : `Set study times (${todo.length} ${todo.length === 1 ? "course" : "courses"})`}
    </button>
  );

  const edit = () =>
    setDraft(
      plan ?? {
        minutesPerDay: 120, days: DEFAULT_DAYS, startDate: toDateKey(new Date()),
        basis: "topics", courseHours: {}, targetDate: null,
      }
    );

  const save = async (next: StudyPlan) => {
    setSaving(true);
    try {
      // Saving fixes the deadline at the date this plan works out to.
      const res = await fetch("/api/interview-prep/plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...next, targetDate: buildSchedule(courses, next).finishDate }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.plan) throw new Error(data.error || "Could not save the study plan.");
      onSaved(data.plan);
      setDraft(null);
      toast.success(data.plan.targetDate ? `Deadline set: ${formatDay(data.plan.targetDate)}` : "Study plan saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the study plan.");
    } finally {
      setSaving(false);
    }
  };

  if (draft) {
    return (
      <PlanForm courses={courses} draft={draft} setDraft={setDraft} saving={saving} onSave={() => save(draft)} onCancel={() => setDraft(null)} />
    );
  }

  if (!plan || !schedule) {
    return (
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <CalendarCheck size={18} className="text-indigo-400" /> Study plan
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Set how long you study each day and get a finish date for every course in your line-up.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {studyTimesButton}
          <button onClick={edit} className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold">
            Set my deadline
          </button>
        </div>
      </section>
    );
  }

  const { finishDate } = schedule;
  const slip = plan.targetDate && finishDate ? daysBetween(plan.targetDate, finishDate) : 0;

  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-zinc-400 flex items-center gap-2">
            <CalendarCheck size={16} className="text-indigo-400" /> Study plan
          </h2>
          {finishDate ? (
            <>
              <p className="text-2xl font-black mt-2">Finish everything by {formatDay(finishDate)}</p>
              <p className="text-sm text-zinc-400 mt-1">
                {formatMinutes(schedule.remainingMinutes)} left at {formatMinutes(plan.minutesPerDay)} a day,{" "}
                {plan.days.length === 7 ? "every day" : `${plan.days.length} days a week`}: {days(schedule.studyDays)} of study.
              </p>
              {plan.targetDate && (
                <p className={`text-sm font-semibold mt-2 ${slip > 0 ? "text-amber-300" : "text-emerald-400"}`}>
                  {slip > 0
                    ? `${days(slip)} behind your deadline of ${formatDay(plan.targetDate)}`
                    : slip < 0
                      ? `${days(-slip)} ahead of your deadline of ${formatDay(plan.targetDate)}`
                      : "On track for your deadline"}
                </p>
              )}
            </>
          ) : (
            <p className="text-2xl font-black mt-2">
              {courses.length ? "Everything in your line-up is finished" : "Add courses to your line-up to get a finish date"}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {studyTimesButton}
          {slip !== 0 && (
            <button onClick={() => save(plan)} disabled={saving} className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60">
              Reset deadline
            </button>
          )}
          <button onClick={edit} className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 flex items-center gap-1.5">
            <Settings2 size={13} /> Edit plan
          </button>
        </div>
      </div>

      {schedule.nextSession.length > 0 && (
        <div className="border-t border-zinc-800 pt-4">
          <h3 className="text-sm font-bold text-zinc-300 mb-2">Your next {formatMinutes(plan.minutesPerDay)}</h3>
          <ul className="space-y-1.5">
            {schedule.nextSession.map(t => (
              <li key={t.lessonId}>
                <button
                  onClick={() => router.push(`/admin/interview-prep/${t.courseId}?topic=${t.lessonId}`)}
                  className="w-full text-left flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-zinc-950/60 border border-zinc-800 hover:border-indigo-500/60"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-zinc-100">{t.title}</span>
                    <span className="block text-xs text-zinc-500 truncate">{t.courseTitle}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 text-xs text-zinc-400">
                    {t.partial ? `first ${formatMinutes(t.minutes)}` : formatMinutes(t.minutes)} <ChevronRight size={14} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const BASES: [PlanBasis, string, string][] = [
  ["topics", "Topic times", "The study time of every topic added up."],
  ["course", "Full course length", "The length shown on each course."],
];
const FIELD = "bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500";

function PlanForm({ courses, draft, setDraft, saving, onSave, onCancel }: {
  courses: PlanCourse[];
  draft: StudyPlan;
  setDraft: (plan: StudyPlan) => void;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const set = (patch: Partial<StudyPlan>) => setDraft({ ...draft, ...patch });
  const valid = draft.days.length > 0 && draft.minutesPerDay >= 15 && draft.minutesPerDay <= 960 && !!draft.startDate;
  const finish = (basis: PlanBasis) => (valid ? buildSchedule(courses, { ...draft, basis }).finishDate : null);

  // Once study times are set, both give the same date and there is nothing to choose.
  const dates = { topics: finish("topics"), course: finish("course") };
  const showBasis = dates.topics && dates.course && Math.abs(daysBetween(dates.topics, dates.course)) > 2;

  const setHours = (id: string, text: string) => {
    const courseHours = { ...draft.courseHours };
    const hours = Number(text);
    if (hours > 0 && hours <= 2000) courseHours[id] = hours;
    else delete courseHours[id];
    set({ courseHours });
  };

  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6">
      <h2 className="text-lg font-bold flex items-center gap-2">
        <CalendarCheck size={18} className="text-indigo-400" /> Study plan
      </h2>

      <div className="flex flex-wrap gap-6">
        <label className="text-sm text-zinc-300">
          <span className="block mb-1.5">Hours a day</span>
          <input
            type="number" min={0.25} max={16} step={0.25} defaultValue={draft.minutesPerDay / 60}
            onChange={e => set({ minutesPerDay: Math.round(Number(e.target.value) * 60) })}
            className={`${FIELD} w-28`}
          />
        </label>
        <label className="text-sm text-zinc-300">
          <span className="block mb-1.5">Start date</span>
          <input
            type="date" value={draft.startDate} onChange={e => set({ startDate: e.target.value })}
            className={`${FIELD} [color-scheme:dark]`}
          />
        </label>
        <fieldset className="text-sm text-zinc-300">
          <legend className="mb-1.5">Study days</legend>
          <div className="flex flex-wrap gap-1.5">
            {WEEK.map(([d, label]) => {
              const on = draft.days.includes(d);
              return (
                <button
                  key={d} type="button" aria-pressed={on}
                  onClick={() => set({ days: on ? draft.days.filter(x => x !== d) : [...draft.days, d] })}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border ${on ? "bg-indigo-600 border-indigo-500 text-white" : "border-zinc-700 text-zinc-400"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      {showBasis && <fieldset>
        <legend className="text-sm text-zinc-300 mb-2">How long do the courses take?</legend>
        <div className="space-y-2">
          {BASES.map(([id, label, help]) => {
            const date = dates[id];
            return (
              <label key={id} className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${draft.basis === id ? "border-indigo-500 bg-indigo-950/20" : "border-zinc-800"}`}>
                <input type="radio" name="plan-basis" checked={draft.basis === id} onChange={() => set({ basis: id })} className="mt-1 accent-indigo-500" />
                <span>
                  <span className="block text-sm font-bold text-white">
                    {label}
                    {date && <span className="font-semibold text-indigo-300">: finish {formatDay(date)}</span>}
                  </span>
                  <span className="block text-xs text-zinc-400 mt-0.5">{help}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>}
      {!showBasis && dates[draft.basis] && (
        <p className="text-sm text-zinc-300">At this pace you finish on <strong className="text-white">{formatDay(dates[draft.basis]!)}</strong>.</p>
      )}

      {courses.length > 0 && (
        <details className="rounded-xl border border-zinc-800 p-4">
          <summary className="text-sm font-semibold text-zinc-200 cursor-pointer">Change the hours for a course</summary>
          <p className="text-xs text-zinc-400 mt-2">Type the total hours for the whole course. Leave it empty to use the time shown.</p>
          <ul className="mt-3 space-y-3">
            {courses.map(c => {
              const auto = courseLength(c, { basis: draft.basis, courseHours: {} });
              return (
                <li key={c.id}>
                  <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="min-w-0 text-sm text-zinc-200">
                      {c.title}
                      <span className="block text-xs text-zinc-500">{formatMinutes(auto.minutes)}, {SOURCE_LABEL[auto.source]}</span>
                    </span>
                    <input
                      type="number" min={0.5} max={2000} step={0.5} defaultValue={draft.courseHours[c.id] ?? ""}
                      placeholder={String(Math.round(auto.minutes / 6) / 10)} onChange={e => setHours(c.id, e.target.value)}
                      aria-label={`Hours for ${c.title}`} className={`${FIELD} w-28 shrink-0`}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onSave} disabled={saving || !valid} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold flex items-center gap-2 disabled:opacity-60">
          {saving && <Loader2 size={14} className="animate-spin" />} Save deadline
        </button>
        <button onClick={onCancel} disabled={saving} className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-semibold">
          Cancel
        </button>
        {!valid && <span className="text-sm text-amber-300">Pick a start date, at least one study day, and 15 minutes to 16 hours a day.</span>}
      </div>
    </section>
  );
}
