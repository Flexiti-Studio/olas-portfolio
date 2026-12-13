"use client";

import { useMemo, useRef, useState } from "react";
import { Building, ChevronLeft, ChevronRight, Clock, Eye, Plus, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { DateSectionHeader, NumberBadge } from "@/components/admin/production/DateSection";
import { groupByDateNumbered } from "@/lib/production/dateGroups";
import { STAGES, getAppJobType, type Application, type Stage } from "./ApplicationTracker";

const JOB_TYPE_LABELS = { remote: "Remote", hybrid: "Hybrid", "in-person": "Onsite", onsite: "Onsite" };
const PAGE_SIZE = 12;
const ACTION = "inline-flex items-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-sm transition-colors cursor-pointer";

const PAGE_BUTTON = `${ACTION} text-zinc-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed`;

interface Props {
  applications: Application[];
  onAdd: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onStageChange: (id: string, stage: Stage) => void;
}

/** Application cards in a grid under date sections, 12 per page. */
export default function ApplicationGrid({ applications, onAdd, onOpen, onDelete, onStageChange }: Props) {
  const topRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(applications.length / PAGE_SIZE));
  // Deleting the last card on the last page leaves `page` one too high.
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const groups = useMemo(
    () => groupByDateNumbered(applications.slice(start, start + PAGE_SIZE), (app) => app.created_at),
    [applications, start]
  );

  const goTo = (next: number) => {
    setPage(next);
    topRef.current?.scrollIntoView({ block: "start" });
  };

  return (
    <div ref={topRef} className="space-y-8 scroll-mt-4">
      <button
        type="button"
        onClick={onAdd}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black hover:bg-zinc-200 transition-colors cursor-pointer"
      >
        <Plus size={16} /> Add application
      </button>

      {applications.length === 0 && (
        <p className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
          No applications to show.
        </p>
      )}

      {groups.map((group) => (
        <section key={group.label} className="space-y-3">
          <DateSectionHeader label={group.label} count={group.items.length} noun="application" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {group.items.map(({ item: app, n }) => {
              const jobType = getAppJobType(app);
              return (
                <article key={app.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                  <div className="flex items-start gap-3">
                    <NumberBadge n={start + n} />
                    <button
                      type="button"
                      onClick={() => onOpen(app.id)}
                      className="min-w-0 text-left text-base font-semibold leading-6 text-white break-words hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      {app.job_title}
                    </button>
                  </div>
                  <p className="flex items-center gap-2 text-sm text-zinc-300">
                    <Building size={14} className="shrink-0 text-zinc-500" />
                    <span className="min-w-0 break-words">
                      {app.company}
                      {jobType && ` · ${JOB_TYPE_LABELS[jobType]}`}
                    </span>
                  </p>
                  <p className="flex items-center gap-2 text-sm text-zinc-400">
                    <Clock size={14} className="shrink-0 text-zinc-500" />
                    {app.created_at ? formatDistanceToNow(new Date(app.created_at), { addSuffix: true }) : "No date"}
                  </p>
                  <select
                    aria-label={`Stage of ${app.job_title}`}
                    value={app.stage}
                    onChange={(e) => onStageChange(app.id, e.target.value as Stage)}
                    className="mt-auto w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-zinc-500"
                  >
                    {STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {stage}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => onOpen(app.id)} className={`${ACTION} text-zinc-300 hover:text-white`}>
                      <Eye size={14} /> View details
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${app.job_title}`}
                      onClick={() => onDelete(app.id)}
                      className={`${ACTION} text-red-400 hover:border-red-500/40 hover:bg-red-500/10`}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {pageCount > 1 && (
        <nav aria-label="Application pages" className="flex items-center justify-center gap-4 border-t border-zinc-800 pt-5">
          <button type="button" onClick={() => goTo(current - 1)} disabled={current === 1} className={PAGE_BUTTON}>
            <ChevronLeft size={14} /> Previous
          </button>
          <span className="text-sm text-zinc-400">
            Page {current} of {pageCount}
          </span>
          <button type="button" onClick={() => goTo(current + 1)} disabled={current === pageCount} className={PAGE_BUTTON}>
            Next <ChevronRight size={14} />
          </button>
        </nav>
      )}
    </div>
  );
}
