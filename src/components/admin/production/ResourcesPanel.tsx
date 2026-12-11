"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Pencil, Plus, Trash2, Check, X } from "lucide-react";
import { errMessage } from "@/lib/production/paths";
import { RESOURCE_KINDS, RESOURCE_STATUSES } from "@/lib/production/resources";
import { api, type ContentFull, type ProductionResource } from "@/lib/production/client";
import { groupByDateNumbered } from "@/lib/production/dateGroups";
import { DateSectionHeader, NumberBadge } from "./DateSection";

const field = "w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500/60";

type Form = {
  title: string;
  kind: string;
  url: string;
  author: string;
  published: string;
  claims: string;
  section: string;
  status: string;
  notes: string;
};

const empty: Form = { title: "", kind: "article", url: "", author: "", published: "", claims: "", section: "", status: "unverified", notes: "" };

const toForm = (r: ProductionResource): Form => ({
  title: r.title,
  kind: r.kind,
  url: r.url ?? "",
  author: r.author ?? "",
  published: r.published ?? "",
  claims: r.claims ?? "",
  section: r.section ?? "",
  status: r.status,
  notes: r.notes ?? "",
});

const STATUS_STYLE: Record<string, string> = {
  verified: "text-emerald-400 border-emerald-500/30",
  unverified: "text-zinc-400 border-zinc-600",
  disputed: "text-red-400 border-red-500/30",
};

/** The sources a content relies on. They become sources.md in the zip. */
export default function ResourcesPanel({ content, sections, reload }: { content: ContentFull; sections: string[]; reload: () => Promise<unknown> }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const base = `/api/production/${content.id}/resources`;

  const save = async (form: Form, id?: string) => {
    try {
      await api(id ? `${base}/${id}` : base, { method: id ? "PATCH" : "POST", json: form });
      setAdding(false);
      setEditing(null);
      await reload();
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  const setStatus = async (r: ProductionResource, status: string) => {
    await api(`${base}/${r.id}`, { method: "PATCH", json: { status } }).catch((e) => toast.error(errMessage(e)));
    await reload();
  };

  const del = async (r: ProductionResource) => {
    if (!confirm(`Remove "${r.title}"?`)) return;
    await api(`${base}/${r.id}`, { method: "DELETE" });
    await reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Resources</h2>
          <p className="text-xs text-zinc-400">
            The main sources this video uses. Tag each with the claims (C1, C2…) and script section it supports. They become
            sources.md in the zip.
          </p>
        </div>
        {!adding && (
          <button
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 text-black font-semibold px-4 py-2 text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add source
          </button>
        )}
      </div>

      {adding && <ResourceForm initial={empty} sections={sections} onSave={(f) => save(f)} onCancel={() => setAdding(false)} />}

      {content.resources.length === 0 && !adding ? (
        <p className="text-sm text-zinc-500 text-center py-10 rounded-2xl border border-dashed border-zinc-800">
          No sources yet. Add the articles, books, reports and videos you are building the story on.
        </p>
      ) : (
        // Date sections by when each source was added (kept in your order); numbers run across sections.
        <div className="space-y-5">
          {groupByDateNumbered(content.resources, (r) => r.createdAt).map((section) => (
            <div key={section.label} className="space-y-2">
              <DateSectionHeader label={section.label} count={section.items.length} noun="source" />
        <ul className="space-y-2">
          {section.items.map(({ item: r, n }) =>
            editing === r.id ? (
              <li key={r.id}>
                <ResourceForm initial={toForm(r)} sections={sections} onSave={(f) => save(f, r.id)} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={r.id} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 flex gap-3">
                <NumberBadge n={n} />
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-sm font-medium flex flex-wrap items-center gap-2">
                    {r.url ? (
                      <a href={r.url} target="_blank" rel="noreferrer" className="hover:text-amber-300 inline-flex items-center gap-1">
                        {r.title} <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      r.title
                    )}
                    <span className="text-[10px] rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-400">{r.kind}</span>
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {[r.author, r.published].filter(Boolean).join(" · ") || "No author or date"}
                    {r.section && <> · section: <span className="text-zinc-300">{r.section}</span></>}
                    {r.claims && <> · claims: <span className="text-zinc-300">{r.claims}</span></>}
                  </p>
                  {r.notes && <p className="text-xs text-zinc-400 whitespace-pre-line line-clamp-3">{r.notes}</p>}
                </div>
                <div className="flex items-start gap-1 shrink-0">
                  <select
                    value={r.status}
                    onChange={(e) => setStatus(r, e.target.value)}
                    className={`text-[11px] rounded border bg-transparent px-1.5 py-1 cursor-pointer ${STATUS_STYLE[r.status] ?? ""}`}
                  >
                    {RESOURCE_STATUSES.map((s) => (
                      <option key={s.id} value={s.id} className="bg-zinc-900 text-white">
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button onClick={() => setEditing(r.id)} className="p-1.5 text-zinc-500 hover:text-white cursor-pointer" title="Edit">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => del(r)} className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer" title="Remove">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            )
          )}
        </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ResourceForm({
  initial,
  sections,
  onSave,
  onCancel,
}: {
  initial: Form;
  sections: string[];
  onSave: (f: Form) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState<Form>(initial);
  const up = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (f.title.trim()) onSave(f);
      }}
      className="rounded-xl border border-amber-500/30 bg-zinc-900/60 p-3 grid sm:grid-cols-2 gap-2"
    >
      <input autoFocus required value={f.title} onChange={(e) => up({ title: e.target.value })} placeholder="Title of the source" className={`${field} sm:col-span-2`} />
      <input type="url" value={f.url} onChange={(e) => up({ url: e.target.value })} placeholder="https://…" className={field} />
      <div className="grid grid-cols-2 gap-2">
        <select value={f.kind} onChange={(e) => up({ kind: e.target.value })} className={field}>
          {RESOURCE_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <select value={f.status} onChange={(e) => up({ status: e.target.value })} className={field}>
          {RESOURCE_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <input value={f.author} onChange={(e) => up({ author: e.target.value })} placeholder="Author / publisher" className={field} />
      <input value={f.published} onChange={(e) => up({ published: e.target.value })} placeholder="Date, e.g. 5 Jul 2010" className={field} />
      <input value={f.claims} onChange={(e) => up({ claims: e.target.value })} placeholder="Claims it supports, e.g. C1, C9" className={field} />
      <select value={f.section} onChange={(e) => up({ section: e.target.value })} className={field}>
        <option value="">Script section (optional)</option>
        {Array.from(new Set([...sections, ...(f.section ? [f.section] : [])])).map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <textarea
        value={f.notes}
        onChange={(e) => up({ notes: e.target.value })}
        placeholder="Notes: the exact figure or line it confirms, caveats, what is disputed"
        className={`${field} sm:col-span-2 min-h-[80px]`}
      />
      <div className="sm:col-span-2 flex gap-2">
        <button className="inline-flex items-center gap-1 rounded-lg bg-white text-black text-sm font-semibold px-3 py-1.5 cursor-pointer">
          <Check className="w-4 h-4" /> Save
        </button>
        <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 text-sm px-3 py-1.5 cursor-pointer">
          <X className="w-4 h-4" /> Cancel
        </button>
      </div>
    </form>
  );
}
