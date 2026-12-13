"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Clapperboard, Loader2, Plus, FolderOpen, Trash2 } from "lucide-react";
import { PRODUCTION_STATUSES, errMessage } from "@/lib/production/paths";
import { api, type CampaignSummary } from "@/lib/production/client";
import { groupByDateNumbered } from "@/lib/production/dateGroups";
import { DateSectionHeader, NumberBadge } from "./DateSection";
import DeleteCampaignDialog from "./DeleteCampaignDialog";

/** /admin/production: every campaign (e.g. The Builder's Library), and a form to start one. */
export default function CampaignList() {
  const [items, setItems] = useState<CampaignSummary[] | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<CampaignSummary | null>(null);
  // Date sections by last activity (the API already returns newest first).
  const groups = useMemo(() => groupByDateNumbered(items ?? [], (c) => c.updatedAt), [items]);

  const load = () =>
    api<{ campaigns: CampaignSummary[] }>("/api/production/campaigns")
      .then((d) => setItems(d.campaigns))
      .catch((e) => {
        toast.error(errMessage(e));
        setItems([]);
      });

  useEffect(() => {
    load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await api("/api/production/campaigns", { method: "POST", json: { name, description } });
      setName("");
      setDescription("");
      toast.success("Campaign created");
      await load();
    } catch (err) {
      toast.error(errMessage(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Clapperboard className="w-6 h-6 text-amber-400" /> Production
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          A campaign is a channel or series. Inside it, each content is one video that moves from idea to published,
          with versions at every stage and one zip that drops into the video project.
        </p>
      </header>

      <form onSubmit={create} className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2">
        <p className="text-sm font-semibold">New campaign</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name, e.g. The Builder's Library"
            className="sm:w-72 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-amber-500/60"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What it is about (optional)"
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-amber-500/60"
          />
          <button
            disabled={creating || !name.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 text-black font-semibold px-5 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Create
          </button>
        </div>
        <p className="text-[11px] text-zinc-500">
          New campaigns start with the script sections Hook, Story, Turning point, Pattern, Your move, Outro. You can
          change them in the campaign settings.
        </p>
      </form>

      {items === null ? (
        <div className="flex justify-center py-16 text-zinc-500">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-zinc-500 text-center py-12">No campaigns yet. Create your first one above.</p>
      ) : (
        <div className="space-y-6">
          {groups.map((section) => (
            <div key={section.label} className="space-y-3">
              <DateSectionHeader label={section.label} count={section.items.length} noun="campaign" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {section.items.map(({ item: c, n }) => (
            <div key={c.id} className="relative">
            <Link
              href={`/admin/production/${c.id}`}
              className="h-full rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 hover:border-amber-500/50 transition-colors flex flex-col gap-3"
            >
              <div className="flex items-start gap-3">
                <NumberBadge n={n} className="mt-2" />
                <span className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center shrink-0">
                  <FolderOpen className="w-5 h-5 text-amber-400" />
                </span>
                <div className="min-w-0 pr-8">
                  <p className="font-semibold leading-snug">{c.name}</p>
                  <p className="text-xs text-zinc-500">
                    {c.contentCount} content{c.contentCount === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              {c.description && <p className="text-sm text-zinc-400 line-clamp-2">{c.description}</p>}
              <div className="flex flex-wrap gap-1.5 mt-auto">
                {PRODUCTION_STATUSES.filter((s) => c.byStatus[s.id]).map((s) => (
                  <span key={s.id} className="text-[11px] rounded-full border border-zinc-700 px-2 py-0.5 text-zinc-300">
                    {s.label} {c.byStatus[s.id]}
                  </span>
                ))}
              </div>
            </Link>
            {/* Beside the link, not inside it: a button can't be nested in a link. */}
            <button
              type="button"
              onClick={() => setToDelete(c)}
              aria-label={`Delete ${c.name}`}
              title="Delete campaign"
              className="absolute right-3 top-3 rounded-lg p-2 text-zinc-500 hover:bg-red-500/10 hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            </div>
          ))}
        </div>
            </div>
          ))}
        </div>
      )}

      {toDelete && (
        <DeleteCampaignDialog
          campaign={toDelete}
          contentCount={toDelete.contentCount}
          onClose={() => setToDelete(null)}
          onDeleted={() => {
            setItems((all) => all?.filter((c) => c.id !== toDelete.id) ?? null);
            setToDelete(null);
          }}
        />
      )}
    </div>
  );
}
