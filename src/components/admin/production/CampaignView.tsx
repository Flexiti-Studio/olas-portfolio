"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Settings2, Trash2, ArrowUp, ArrowDown, X, Paperclip, BookOpen, AlertCircle } from "lucide-react";
import { PRODUCTION_STATUSES, errMessage, slugify } from "@/lib/production/paths";
import { api, type Campaign, type ContentSummary } from "@/lib/production/client";
import { groupByDateNumbered } from "@/lib/production/dateGroups";
import { DateSectionHeader, NumberBadge } from "./DateSection";
import DeleteCampaignDialog from "./DeleteCampaignDialog";
import ReadMore from "./ReadMore";

type CampaignWithContents = Campaign & { contents: ContentSummary[] };

const input = "w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-amber-500/60";

/** /admin/production/[campaignId]: the campaign's contents, a form for a new one, and settings. */
export default function CampaignView({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [c, setC] = useState<CampaignWithContents | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [showSettings, setShowSettings] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(
    () =>
      api<{ campaign: CampaignWithContents }>(`/api/production/campaigns/${campaignId}`)
        .then((d) => setC(d.campaign))
        .catch((e) => toast.error(errMessage(e))),
    [campaignId]
  );
  useEffect(() => {
    load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const d = await api<{ content: { id: string } }>(`/api/production/campaigns/${campaignId}/contents`, {
        method: "POST",
        json: { title, description },
      });
      router.push(`/admin/production/${campaignId}/${d.content.id}`);
    } catch (err) {
      toast.error(errMessage(err));
      setCreating(false);
    }
  };

  if (!c) {
    return (
      <div className="flex justify-center py-24 text-zinc-500">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  const shown = filter === "all" ? c.contents : c.contents.filter((x) => x.status === filter);
  // Date sections by last activity; the API returns newest first. Numbers run across sections.
  const groups = groupByDateNumbered(shown, (x) => x.updatedAt);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="min-w-0">
          <Link href="/admin/production" className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1">
            <ArrowLeft className="w-3 h-3" /> All campaigns
          </Link>
          <h1 className="text-2xl font-bold tracking-tight mt-1">{c.name}</h1>
          {c.description && <ReadMore text={c.description} className="text-sm text-zinc-400 mt-1 max-w-2xl" />}
        </div>
        <button
          onClick={() => setShowSettings((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 px-3 py-2 text-sm text-zinc-300 hover:border-amber-500/50 cursor-pointer self-start md:self-auto"
        >
          <Settings2 className="w-4 h-4" /> Campaign settings
        </button>
      </div>

      {showSettings && <CampaignSettings campaign={c} onSaved={load} />}

      <form onSubmit={create} className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2">
        <p className="text-sm font-semibold">New content</p>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. How M-Pesa beat the banks" className={input} />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description: the story, the angle, the one lesson"
          className={`${input} min-h-[70px]`}
        />
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-zinc-500">
            {title.trim() ? (
              <>
                Folder: <code className="text-zinc-300">{slugify(title) || "video"}</code> · starts with Idea v1 and a script
                with {c.sectionTemplate.length} sections
              </>
            ) : (
              "Starts with Idea v1 and a script split into the campaign's sections."
            )}
          </p>
          <button
            disabled={creating || !title.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 text-black font-semibold px-5 py-2.5 text-sm disabled:opacity-50 cursor-pointer shrink-0"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Create content
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {[{ id: "all", label: "All" }, ...PRODUCTION_STATUSES].map((s) => {
          const n = s.id === "all" ? c.contents.length : c.contents.filter((x) => x.status === s.id).length;
          return (
            <button
              key={s.id}
              onClick={() => setFilter(s.id)}
              className={`text-xs rounded-full px-3 py-1.5 border cursor-pointer ${
                filter === s.id ? "bg-white text-black border-white font-semibold" : "border-zinc-700 text-zinc-400 hover:text-white"
              }`}
            >
              {s.label} <span className="opacity-60">{n}</span>
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-zinc-500 text-center py-10">No content here yet.</p>
      ) : (
        <div className="space-y-6">
          {groups.map((section) => (
            <div key={section.label} className="space-y-3">
              <DateSectionHeader label={section.label} count={section.items.length} noun="content" />
        <ul className="grid sm:grid-cols-2 gap-3">
          {section.items.map(({ item: x, n }) => (
            <li key={x.id}>
              <Link
                href={`/admin/production/${campaignId}/${x.id}`}
                className="block rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 hover:border-amber-500/50 transition-colors h-full"
              >
                <div className="flex items-start justify-between gap-2">
                  <NumberBadge n={n} />
                  <p className="font-semibold leading-snug flex-1">{x.title}</p>
                  <span className="text-[11px] rounded-full bg-amber-400/10 text-amber-300 px-2 py-0.5 shrink-0">
                    {PRODUCTION_STATUSES.find((s) => s.id === x.status)?.label ?? x.status}
                  </span>
                </div>
                {x.description && <p className="text-sm text-zinc-400 mt-1 line-clamp-2">{x.description}</p>}
                <div className="flex items-center gap-3 mt-3 text-[11px] text-zinc-500">
                  <span className="font-mono truncate">{x.slug}</span>
                  <span className="inline-flex items-center gap-1">
                    <Paperclip className="w-3 h-3" /> {x.assetCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> {x.resourceCount}
                  </span>
                  {x.missingCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <AlertCircle className="w-3 h-3" /> {x.missingCount} to source
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CampaignSettings({ campaign, onSaved }: { campaign: CampaignWithContents; onSaved: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(campaign.name);
  const [description, setDescription] = useState(campaign.description ?? "");
  const [sections, setSections] = useState<string[]>(campaign.sectionTemplate);
  const [wpm, setWpm] = useState(campaign.wordsPerMinute);
  const [newSection, setNewSection] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const move = (i: number, d: -1 | 1) =>
    setSections((s) => {
      const n = [...s];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  const save = async () => {
    setSaving(true);
    try {
      await api(`/api/production/campaigns/${campaign.id}`, {
        method: "PATCH",
        json: { name, description, sectionTemplate: sections, wordsPerMinute: wpm },
      });
      toast.success("Campaign saved");
      onSaved();
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 grid md:grid-cols-2 gap-5">
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={input} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">Description</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} className={`${input} min-h-[90px]`} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">Narration pace (words per minute, for timing estimates)</span>
          <input type="number" min={60} max={250} value={wpm} onChange={(e) => setWpm(Number(e.target.value))} className={`${input} w-32`} />
        </label>
      </div>
      <div className="space-y-2">
        <p className="text-xs text-zinc-400">Script sections (new scripts start with these, in this order)</p>
        <ul className="space-y-1.5">
          {sections.map((s, i) => (
            <li key={`${s}-${i}`} className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm">
              <NumberBadge n={i + 1} />
              <input
                value={s}
                onChange={(e) => setSections((all) => all.map((x, j) => (j === i ? e.target.value : x)))}
                className="flex-1 bg-transparent outline-none"
              />
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="text-zinc-500 hover:text-white disabled:opacity-30 cursor-pointer">
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button type="button" disabled={i === sections.length - 1} onClick={() => move(i, 1)} className="text-zinc-500 hover:text-white disabled:opacity-30 cursor-pointer">
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setSections((all) => all.filter((_, j) => j !== i))} className="text-zinc-500 hover:text-red-400 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input
            value={newSection}
            onChange={(e) => setNewSection(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && newSection.trim()) {
                e.preventDefault();
                setSections((s) => [...s, newSection.trim()]);
                setNewSection("");
              }
            }}
            placeholder="Add a section"
            className={input}
          />
        </div>
        <div className="flex justify-between pt-2">
          <button onClick={() => setConfirmingDelete(true)} className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-red-400 cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" /> Delete campaign
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="rounded-xl bg-white text-black font-semibold px-4 py-2 text-sm disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>
      {confirmingDelete && (
        <DeleteCampaignDialog
          campaign={campaign}
          contentCount={campaign.contents.length}
          onClose={() => setConfirmingDelete(false)}
          onDeleted={() => router.push("/admin/production")}
        />
      )}
    </section>
  );
}
