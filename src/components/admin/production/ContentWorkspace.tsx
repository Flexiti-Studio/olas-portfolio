"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Download,
  Loader2,
  Trash2,
  Lightbulb,
  PenLine,
  Images,
  Film,
  ImagePlay,
  Palette,
  FileText,
  Shapes,
  Mic,
  Music,
  AudioWaveform,
  PackageCheck,
  MonitorPlay,
  BookOpen,
  Star,
  Plus,
  Copy,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { PRODUCTION_STATUSES, STAGES, errMessage, type StageId } from "@/lib/production/paths";
import { api, type ContentFull, type StageVersion } from "@/lib/production/client";
import { FlushRegistry } from "./versionDraft";
import { StageEditor } from "./StageEditors";
import ReadMore from "./ReadMore";
import ResourcesPanel from "./ResourcesPanel";

type View = StageId | "resources";

const STAGE_ICONS: Record<View, React.ComponentType<{ className?: string }>> = {
  idea: Lightbulb,
  script: PenLine,
  assets: Images,
  video: Film,
  thumbnail: ImagePlay,
  reference: Palette,
  document: FileText,
  other: Shapes,
  voice: Mic,
  music: Music,
  sfx: AudioWaveform,
  ready: PackageCheck,
  published: MonitorPlay,
  resources: BookOpen,
};

/** /admin/production/[campaignId]/[contentId]: one video, its stages down the left. */
export default function ContentWorkspace({ campaignId, contentId }: { campaignId: string; contentId: string }) {
  const router = useRouter();
  const [content, setContent] = useState<ContentFull | null>(null);
  const [view, setView] = useState<View>("idea");
  const [selected, setSelected] = useState<Record<string, string>>({}); // stage -> version id being viewed
  const flushers = useRef(new Set<() => Promise<void>>());

  const load = useCallback(
    () =>
      api<{ content: ContentFull }>(`/api/production/${contentId}`)
        .then((d) => setContent(d.content))
        .catch((e) => toast.error(errMessage(e))),
    [contentId]
  );
  useEffect(() => {
    load();
    const v = new URLSearchParams(window.location.search).get("view");
    if (v && (v === "resources" || STAGES.some((s) => s.id === v))) setView(v as View);
  }, [load]);

  const go = (v: View) => {
    setView(v);
    const url = new URL(window.location.href);
    url.searchParams.set("view", v);
    window.history.replaceState(null, "", url);
  };

  const register = useCallback((fn: () => Promise<void>) => {
    flushers.current.add(fn);
    return () => void flushers.current.delete(fn);
  }, []);
  const flushAll = () => Promise.all(Array.from(flushers.current).map((f) => f()));

  /** Merge a saved version back so switching tabs shows the latest data. */
  const onVersionSaved = useCallback((v: StageVersion) => {
    setContent((c) => (c ? { ...c, versions: c.versions.map((x) => (x.id === v.id ? v : x)) } : c));
  }, []);

  const patchContent = async (json: Record<string, unknown>) => {
    try {
      const d = await api<{ content: ContentFull }>(`/api/production/${contentId}`, { method: "PATCH", json });
      setContent((c) => (c ? { ...c, ...d.content, campaign: c.campaign, versions: c.versions, assets: c.assets, resources: c.resources } : c));
      return true;
    } catch (e) {
      toast.error(errMessage(e));
      return false;
    }
  };

  const byStage = useMemo(() => {
    const m: Record<string, StageVersion[]> = {};
    for (const v of content?.versions ?? []) (m[v.stage] ??= []).push(v);
    return m;
  }, [content?.versions]);

  if (!content) {
    return (
      <div className="flex justify-center py-24 text-zinc-500">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  const download = async () => {
    await flushAll();
    window.location.href = `/api/production/${contentId}/zip`;
  };

  const remove = async () => {
    if (!confirm(`Delete "${content.title}" with all its versions, resources and uploaded files? This cannot be undone.`)) return;
    await api(`/api/production/${contentId}`, { method: "DELETE" });
    router.push(`/admin/production/${campaignId}`);
  };

  const stage = view === "resources" ? null : STAGES.find((s) => s.id === view)!;
  const versions = stage ? byStage[stage.id] ?? [] : [];
  const active =
    versions.find((v) => v.id === selected[view]) ?? versions.find((v) => v.isCurrent) ?? versions[versions.length - 1];

  return (
    <FlushRegistry.Provider value={register}>
      <div className="space-y-5">
        <Header content={content} campaignId={campaignId} onPatch={patchContent} onDownload={download} onDelete={remove} />

        <div className="grid lg:grid-cols-[230px_1fr] gap-5 items-start">
          {/* Stage sidebar */}
          <nav className="lg:sticky lg:top-4 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-2 flex lg:flex-col gap-1 overflow-x-auto">
            {STAGES.map((s, i) => {
              const Icon = STAGE_ICONS[s.id];
              const vs = byStage[s.id] ?? [];
              const cur = vs.find((v) => v.isCurrent);
              const isHere = content.status === s.status;
              const firstOfGroup = i === 0 || STAGES[i - 1].group !== s.group;
              const assetCount = s.kinds.length ? content.assets.filter((a) => a.versionId === cur?.id).length : 0;
              return (
                <React.Fragment key={s.id}>
                {firstOfGroup && (
                  <p className="hidden lg:flex items-center justify-between px-3 pt-2 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {s.group}
                    {isHere && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title={`The content is at ${PRODUCTION_STATUSES.find((x) => x.id === s.status)?.label}`} />}
                  </p>
                )}
                <button
                  onClick={() => go(s.id)}
                  className={`shrink-0 lg:w-full text-left rounded-xl px-3 py-2 flex items-center gap-2.5 cursor-pointer transition-colors ${
                    view === s.id ? "bg-white text-black" : "text-zinc-300 hover:bg-zinc-800/70"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${view === s.id ? "" : isHere ? "text-amber-400" : "text-zinc-500"}`} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium leading-tight">
                      <span className={`tabular-nums mr-1.5 ${view === s.id ? "text-zinc-500" : "text-zinc-600"}`}>{i + 1}</span>
                      {s.label}
                    </span>
                    <span className={`block text-[11px] ${view === s.id ? "text-zinc-600" : "text-zinc-500"}`}>
                      {cur
                        ? `${cur.name}${vs.length > 1 ? ` of ${vs.length}` : ""}${s.kinds.length ? ` · ${assetCount} file${assetCount === 1 ? "" : "s"}` : ""}`
                        : s.id === "ready"
                          ? "Checklist & zip"
                          : "Not started"}
                    </span>
                  </span>
                </button>
                </React.Fragment>
              );
            })}
            <div className="hidden lg:block h-px bg-zinc-800 my-1" />
            <button
              onClick={() => go("resources")}
              className={`shrink-0 lg:w-full text-left rounded-xl px-3 py-2.5 flex items-center gap-2.5 cursor-pointer ${
                view === "resources" ? "bg-white text-black" : "text-zinc-300 hover:bg-zinc-800/70"
              }`}
            >
              <BookOpen className={`w-4 h-4 ${view === "resources" ? "" : "text-zinc-500"}`} />
              <span className="flex-1">
                <span className="block text-sm font-medium leading-tight">Resources</span>
                <span className={`block text-[11px] ${view === "resources" ? "text-zinc-600" : "text-zinc-500"}`}>
                  {content.resources.length} source{content.resources.length === 1 ? "" : "s"}
                </span>
              </span>
            </button>
          </nav>

          {/* Stage panel */}
          <div className="min-w-0 space-y-4">
            {view === "resources" ? (
              <ResourcesPanel content={content} sections={sectionNames(byStage.script)} reload={load} />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">{stage!.label}</h2>
                  {content.status === stage!.status ? (
                    <span className="text-xs text-amber-300">The content is at {statusLabel(stage!.status)}</span>
                  ) : (
                    <button
                      onClick={() => patchContent({ status: stage!.status })}
                      className="text-xs rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:border-amber-500/50 cursor-pointer"
                    >
                      Move content to {statusLabel(stage!.status)}
                    </button>
                  )}
                </div>

                {stage!.id !== "ready" && (
                  <VersionBar
                    contentId={contentId}
                    stage={stage!.id}
                    versions={versions}
                    activeId={active?.id}
                    onSelect={(id) => setSelected((s) => ({ ...s, [stage!.id]: id }))}
                    beforeChange={flushAll}
                    reload={load}
                  />
                )}

                {stage!.id === "ready" ? (
                  <StageEditor stage="ready" content={content} version={null} onVersionSaved={onVersionSaved} reload={load} onDownload={download} goTo={go} />
                ) : active ? (
                  <>
                    {!active.isCurrent && (
                      <p className="text-xs rounded-lg border border-amber-500/30 bg-amber-500/5 text-amber-200 px-3 py-2">
                        You are editing {active.name}, which is not the current version. The zip uses the current one.
                      </p>
                    )}
                    <StageEditor
                      key={active.id}
                      stage={stage!.id}
                      content={content}
                      version={active}
                      onVersionSaved={onVersionSaved}
                      reload={load}
                      onDownload={download}
                      goTo={go}
                      onRenameTitle={(t) => patchContent({ title: t })}
                      onPatchContent={patchContent}
                    />
                  </>
                ) : (
                  <div className="rounded-2xl border border-dashed border-zinc-700 p-10 text-center space-y-3">
                    <p className="text-sm text-zinc-400">No version of {stage!.label} yet.</p>
                    <button
                      onClick={async () => {
                        await api(`/api/production/${contentId}/versions`, { method: "POST", json: { stage: stage!.id } });
                        await load();
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-400 text-black font-semibold px-4 py-2 text-sm cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Start v1
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </FlushRegistry.Provider>
  );
}

const statusLabel = (id: string) => PRODUCTION_STATUSES.find((s) => s.id === id)?.label ?? id;

function sectionNames(scriptVersions?: StageVersion[]): string[] {
  const cur = scriptVersions?.find((v) => v.isCurrent);
  const sections = (cur?.data?.sections ?? []) as { name: string }[];
  return sections.map((s) => s.name).filter(Boolean);
}

/* ------------------------------------------------------------------ header */

function Header({
  content,
  campaignId,
  onPatch,
  onDownload,
  onDelete,
}: {
  content: ContentFull;
  campaignId: string;
  onPatch: (json: Record<string, unknown>) => Promise<boolean>;
  onDownload: () => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(content.title);
  const [description, setDescription] = useState(content.description ?? "");
  const [slug, setSlug] = useState(content.slug);

  const field = "w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500/60";

  return (
    <div className="space-y-2">
      <div className="text-xs text-zinc-400 flex items-center gap-1.5 flex-wrap">
        <Link href="/admin/production" className="hover:text-white">
          Production
        </Link>
        <span>/</span>
        <Link href={`/admin/production/${campaignId}`} className="hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3 h-3" /> {content.campaign.name}
        </Link>
      </div>

      {editing ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={`${field} text-lg font-semibold`} />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className={`${field} min-h-[80px]`} />
          <label className="flex items-center gap-2 text-xs text-zinc-400">
            Folder (slug)
            <input value={slug} onChange={(e) => setSlug(e.target.value)} className={`${field} font-mono max-w-xs`} />
          </label>
          <div className="flex gap-2">
            <button
              onClick={async () => (await onPatch({ title, description, slug })) && setEditing(false)}
              className="inline-flex items-center gap-1 rounded-lg bg-white text-black text-sm font-semibold px-3 py-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" /> Save
            </button>
            <button onClick={() => setEditing(false)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 text-sm px-3 py-1.5 cursor-pointer">
              <X className="w-4 h-4" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight break-words flex items-start gap-2">
              {content.title}
              <button
                onClick={() => {
                  setTitle(content.title);
                  setDescription(content.description ?? "");
                  setSlug(content.slug);
                  setEditing(true);
                }}
                title="Edit title, description and folder"
                className="mt-1.5 text-zinc-500 hover:text-white cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </h1>
            {content.description && (
              <ReadMore text={content.description} className="text-sm text-zinc-400 mt-1 max-w-3xl whitespace-pre-line" />
            )}
            <p className="text-[11px] text-zinc-500 font-mono mt-1">
              videos/{content.slug}/ · public/{content.slug}/
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={onDownload} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 text-black font-semibold px-4 py-2.5 text-sm cursor-pointer">
              <Download className="w-4 h-4" /> Download zip
            </button>
            <button
              onClick={onDelete}
              title="Delete content"
              className="p-2.5 rounded-xl border border-zinc-800 text-zinc-400 hover:text-red-400 hover:border-red-500/40 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- version bar */

function VersionBar({
  contentId,
  stage,
  versions,
  activeId,
  onSelect,
  beforeChange,
  reload,
}: {
  contentId: string;
  stage: string;
  versions: StageVersion[];
  activeId?: string;
  onSelect: (id: string) => void;
  beforeChange: () => Promise<unknown>;
  reload: () => Promise<unknown>;
}) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const active = versions.find((v) => v.id === activeId);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await beforeChange();
      await fn();
      await reload();
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const create = (copyFromId?: string) =>
    run(async () => {
      const d = await api<{ version: StageVersion }>(`/api/production/${contentId}/versions`, {
        method: "POST",
        json: { stage, copyFromId },
      });
      onSelect(d.version.id);
    });

  if (!versions.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {versions.map((v) =>
        renaming === v.id ? (
          <form
            key={v.id}
            onSubmit={(e) => {
              e.preventDefault();
              run(() => api(`/api/production/${contentId}/versions/${v.id}`, { method: "PATCH", json: { name } }));
              setRenaming(null);
            }}
            className="flex items-center gap-1"
          >
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className="w-32 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-xs outline-none" />
            <button className="text-zinc-400 hover:text-white cursor-pointer">
              <Check className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <button
            key={v.id}
            onClick={() => onSelect(v.id)}
            onDoubleClick={() => {
              setRenaming(v.id);
              setName(v.name);
            }}
            title="Click to open, double-click to rename"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer ${
              v.id === activeId ? "border-amber-400 bg-amber-400/10 text-white" : "border-zinc-700 text-zinc-400 hover:text-white"
            }`}
          >
            {v.isCurrent && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
            {v.name}
          </button>
        )
      )}
      <span className="w-px h-5 bg-zinc-800 mx-1" />
      <button
        disabled={busy}
        onClick={() => create()}
        className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-amber-500/50 disabled:opacity-50 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" /> Blank version
      </button>
      {active && (
        <button
          disabled={busy}
          onClick={() => create(active.id)}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-amber-500/50 disabled:opacity-50 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Duplicate {active.name}
        </button>
      )}
      {active && !active.isCurrent && (
        <button
          disabled={busy}
          onClick={() => run(() => api(`/api/production/${contentId}/versions/${active.id}`, { method: "PATCH", json: { isCurrent: true } }))}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-400 text-black font-semibold px-2.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer"
        >
          <Star className="w-3.5 h-3.5" /> Make current
        </button>
      )}
      {active && (
        <button
          disabled={busy}
          onClick={() => {
            if (!confirm(`Delete ${active.name} and its assets?`)) return;
            run(async () => {
              await api(`/api/production/${contentId}/versions/${active.id}`, { method: "DELETE" });
              onSelect("");
            });
          }}
          className="ml-auto inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-400 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" /> Delete {active.name}
        </button>
      )}
      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-500" />}
    </div>
  );
}
