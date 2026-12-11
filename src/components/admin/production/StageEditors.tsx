"use client";

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, CircleAlert, CircleCheck, ClipboardCopy, Download, Loader2, Plus, Star, Trash2, X } from "lucide-react";
import {
  STAGES,
  countWords,
  errMessage,
  markdownToSections,
  newSectionId,
  scriptToMarkdown,
  type ScriptSection,
  type StageId,
} from "@/lib/production/paths";
import { api, type ContentFull, type StageVersion } from "@/lib/production/client";
import { useVersionDraft, type SaveState } from "./versionDraft";
import AssetsPanel from "./AssetsPanel";
import { NumberBadge } from "./DateSection";

interface EditorProps {
  stage: StageId;
  content: ContentFull;
  version: StageVersion | null;
  onVersionSaved: (v: StageVersion) => void;
  reload: () => Promise<unknown>;
  onDownload: () => void;
  goTo: (v: StageId | "resources") => void;
  onRenameTitle?: (title: string) => Promise<boolean>;
  /** Save the content's own fields (title, description). */
  onPatchContent?: (json: Record<string, unknown>) => Promise<boolean>;
}

const field = "w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-amber-500/60";

export function StageEditor(props: EditorProps) {
  const { stage, version } = props;
  if (stage === "ready") return <ReadyPanel {...props} />;
  if (!version) return null;
  switch (stage) {
    case "idea":
      return <IdeaEditor {...props} version={version} />;
    case "script":
      return <ScriptEditor {...props} version={version} />;
    case "assets":
    case "voice":
    case "music":
    case "sfx":
    case "video":
    case "thumbnail":
    case "reference":
    case "document":
    case "other":
      return <AssetStage {...props} version={version} />;
    case "published":
      return <PublishedEditor {...props} version={version} />;
    default:
      return null;
  }
}

function Saved({ state }: { state: SaveState }) {
  if (state === "saving")
    return (
      <span className="text-[11px] text-zinc-500 inline-flex items-center gap-1">
        <Loader2 className="w-3 h-3 animate-spin" /> Saving
      </span>
    );
  if (state === "saved")
    return (
      <span className="text-[11px] text-emerald-500 inline-flex items-center gap-1">
        <Check className="w-3 h-3" /> Saved
      </span>
    );
  return <span className="text-[11px] text-zinc-600">Saves automatically</span>;
}

/* -------------------------------------------------------------------- idea */

type IdeaData = { titleOptions: string[]; hook: string; lesson: string; notes: string };

function IdeaEditor({ content, version, onVersionSaved, onRenameTitle, onPatchContent }: EditorProps & { version: StageVersion }) {
  const { draft, set, state } = useVersionDraft<IdeaData>(content.id, version, onVersionSaved);
  const [option, setOption] = useState("");
  const options = draft.titleOptions ?? [];
  // Content title and description: edited here, saved when the field loses focus.
  const [title, setTitle] = useState(content.title);
  const [description, setDescription] = useState(content.description ?? "");
  // Text of a title option when editing began, to know if it was the starred one.
  const [editingFrom, setEditingFrom] = useState<string | null>(null);

  const saveTitle = async (t: string) => {
    const clean = t.trim();
    if (!clean || clean === content.title) return setTitle(content.title);
    if (!(await onRenameTitle?.(clean))) setTitle(content.title);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3">
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">Title</span>
          <input
            className={`${field} text-base font-semibold`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => saveTitle(title)}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">Description (the story, the angle, the one lesson)</span>
          <textarea
            className={`${field} min-h-[90px]`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => description !== (content.description ?? "") && onPatchContent?.({ description })}
          />
        </label>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <p className="text-xs text-zinc-400">YouTube title options (star one to make it the content title)</p>
          <Saved state={state} />
        </div>
        <ul className="space-y-2">
          {options.map((t, i) => (
            <li key={i} className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-2">
              <NumberBadge n={i + 1} />
              <button
                title="Use as the content title"
                onClick={async () => {
                  if (await onRenameTitle?.(t)) setTitle(t);
                }}
                className="cursor-pointer"
              >
                <Star className={`w-4 h-4 ${t === content.title ? "fill-amber-400 text-amber-400" : "text-zinc-600 hover:text-amber-400"}`} />
              </button>
              <input
                value={t}
                title="Click to edit"
                onFocus={() => setEditingFrom(t)}
                onChange={(e) => set({ titleOptions: options.map((x, j) => (j === i ? e.target.value : x)) })}
                onBlur={async () => {
                  // Editing the starred option keeps the content title in step with it.
                  if (editingFrom === content.title && t.trim() && t !== content.title && (await onRenameTitle?.(t.trim()))) setTitle(t.trim());
                  setEditingFrom(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                className="flex-1 min-w-0 bg-transparent text-sm outline-none border-b border-transparent focus:border-zinc-600"
              />
              <span className={`text-[11px] ${t.length > 70 ? "text-amber-400" : "text-zinc-500"}`} title="Characters; keep under ~70 for mobile">
                {t.length}
              </span>
              <button onClick={() => set({ titleOptions: options.filter((_, j) => j !== i) })} className="text-zinc-500 hover:text-red-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!option.trim()) return;
            set({ titleOptions: [...options, option.trim()] });
            setOption("");
          }}
          className="flex gap-2"
        >
          <input className={field} value={option} onChange={(e) => setOption(e.target.value)} placeholder="Add a title option" />
          <button className="px-3 rounded-xl border border-zinc-800 hover:border-amber-500/50 cursor-pointer">
            <Plus className="w-4 h-4" />
          </button>
        </form>
      </div>

      <div className="space-y-3">
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">Hook (the everyday moment or question, first 10 s)</span>
          <textarea className={`${field} min-h-[80px]`} value={draft.hook ?? ""} onChange={(e) => set({ hook: e.target.value })} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">The lesson / your move (one action the viewer can take this week)</span>
          <textarea className={`${field} min-h-[80px]`} value={draft.lesson ?? ""} onChange={(e) => set({ lesson: e.target.value })} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">Notes, angle, research leads</span>
          <textarea className={`${field} min-h-[140px]`} value={draft.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} />
        </label>
      </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ script */

type ScriptData = { sections: ScriptSection[] };

function ScriptEditor({ content, version, onVersionSaved, goTo }: EditorProps & { version: StageVersion }) {
  const { draft, set, state } = useVersionDraft<ScriptData>(content.id, version, onVersionSaved);
  const sections = draft.sections ?? [];
  const wpm = content.campaign.wordsPerMinute || 150;
  const [newName, setNewName] = useState("");
  const [paste, setPaste] = useState<string | null>(null);

  const total = sections.reduce((n, s) => n + countWords(s.text ?? ""), 0);
  const update = (i: number, patch: Partial<ScriptSection>) =>
    set({ sections: sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: -1 | 1) => {
    const n = [...sections];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    set({ sections: n });
  };
  const sourcesFor = (name: string) => content.resources.filter((r) => r.section === name).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-2.5">
        <p className="text-sm">
          <b>{total.toLocaleString()}</b> words · about <b>{(total / wpm).toFixed(1)} min</b>
          <span className="text-zinc-500"> at {wpm} wpm · {sections.length} sections</span>
        </p>
        <div className="flex items-center gap-3">
          <Saved state={state} />
          <button
            onClick={() => setPaste(paste === null ? "" : null)}
            className="text-xs rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:border-amber-500/50 cursor-pointer"
          >
            Paste script.md
          </button>
          <button
            onClick={() => {
              navigator.clipboard.writeText(scriptToMarkdown(content.title, sections));
              toast.success("script.md copied");
            }}
            className="text-xs rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:border-amber-500/50 inline-flex items-center gap-1 cursor-pointer"
          >
            <ClipboardCopy className="w-3.5 h-3.5" /> Copy as script.md
          </button>
        </div>
      </div>

      {paste !== null && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
          <p className="text-xs text-amber-200">
            Paste a whole script. Each <code>## Heading</code> becomes a section; text above the first heading is ignored.
            This replaces the sections of {version.name}. Duplicate the version first if you want to keep it.
          </p>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} className={`${field} min-h-[160px] font-mono`} />
          <div className="flex gap-2">
            <button
              onClick={() => {
                const parsed = markdownToSections(paste);
                if (!parsed.length) return toast.error("No ## headings found");
                set({ sections: parsed });
                setPaste(null);
                toast.success(`Split into ${parsed.length} sections`);
              }}
              className="rounded-lg bg-white text-black text-sm font-semibold px-3 py-1.5 cursor-pointer"
            >
              Split into sections
            </button>
            <button onClick={() => setPaste(null)} className="rounded-lg border border-zinc-700 text-sm px-3 py-1.5 cursor-pointer">
              Cancel
            </button>
          </div>
        </div>
      )}

      {sections.map((s, i) => {
        const words = countWords(s.text ?? "");
        const srcs = sourcesFor(s.name);
        return (
          <section key={s.id} className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2">
            <div className="flex items-center gap-2">
              <NumberBadge n={i + 1} />
              <input
                value={s.name}
                onChange={(e) => update(i, { name: e.target.value })}
                className="flex-1 bg-transparent text-base font-semibold outline-none border-b border-transparent focus:border-zinc-700"
              />
              <span className="text-[11px] text-zinc-500 whitespace-nowrap">
                {words} words · {Math.round((words / wpm) * 60)} s
              </span>
              <button
                onClick={() => goTo("resources")}
                className={`text-[11px] whitespace-nowrap cursor-pointer ${srcs ? "text-sky-400" : "text-zinc-600 hover:text-zinc-400"}`}
                title="Sources linked to this section"
              >
                {srcs} source{srcs === 1 ? "" : "s"}
              </button>
              <button disabled={i === 0} onClick={() => move(i, -1)} className="text-zinc-500 hover:text-white disabled:opacity-30 cursor-pointer">
                <ArrowUp className="w-4 h-4" />
              </button>
              <button disabled={i === sections.length - 1} onClick={() => move(i, 1)} className="text-zinc-500 hover:text-white disabled:opacity-30 cursor-pointer">
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  if (s.text?.trim() && !confirm(`Remove the section "${s.name}" and its text?`)) return;
                  set({ sections: sections.filter((_, j) => j !== i) });
                }}
                className="text-zinc-500 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <textarea
              value={s.text ?? ""}
              onChange={(e) => update(i, { text: e.target.value })}
              placeholder={`${s.name}: short sentences, written for the ear.`}
              className="w-full min-h-[120px] field-sizing-content bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm leading-relaxed outline-none focus:border-amber-500/60"
            />
          </section>
        );
      })}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          set({ sections: [...sections, { id: newSectionId(), name: newName.trim(), text: "" }] });
          setNewName("");
        }}
        className="flex gap-2"
      >
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add a section" className={field} />
        <button className="inline-flex items-center gap-1 px-4 rounded-xl border border-zinc-800 hover:border-amber-500/50 text-sm cursor-pointer">
          <Plus className="w-4 h-4" /> Add
        </button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------ assets and voice */

type DocData = { doc: string };

function AssetStage({ stage, content, version, onVersionSaved, reload }: EditorProps & { version: StageVersion }) {
  const { draft, set, state, flush } = useVersionDraft<DocData>(content.id, version, onVersionSaved);
  const def = STAGES.find((s) => s.id === stage)!;
  const assets = content.assets.filter((a) => a.versionId === version.id);
  const [busy, setBusy] = useState(false);
  const isVoice = stage === "voice";

  const generate = async () => {
    setBusy(true);
    try {
      await flush();
      const d = await api<{ created: number; images?: number; videos?: number }>(`/api/production/${content.id}/assets`, {
        method: "POST",
        json: isVoice ? { versionId: version.id, takesFromScript: true } : { versionId: version.id, importMediaMd: true },
      });
      toast.success(
        !d.created
          ? "Nothing new to add"
          : d.videos
            ? `Created ${d.images} image slot${d.images === 1 ? "" : "s"} here and ${d.videos} in Video clips`
            : `Created ${d.created} slot${d.created > 1 ? "s" : ""}`
      );
      await reload();
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {def.doc && (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">
            {def.doc} <span className="text-xs font-normal text-zinc-500">→ videos/{content.slug}/{def.doc}</span>
          </p>
          <div className="flex items-center gap-3">
            <Saved state={state} />
            <button
              onClick={generate}
              disabled={busy || (!isVoice && !draft.doc?.trim())}
              className="text-xs rounded-lg border border-amber-500/40 text-amber-300 px-2.5 py-1 disabled:opacity-40 cursor-pointer"
            >
              {busy ? "Creating…" : isVoice ? "Create a take slot per script section" : "Create slots from the IMG/VID table"}
            </button>
          </div>
        </div>
        <textarea
          value={draft.doc ?? ""}
          onChange={(e) => set({ doc: e.target.value })}
          placeholder={
            isVoice
              ? "The AI Studio sheet: voice (Sadaltager), style instructions, one block per take."
              : "Paste media.md: the IMG01…/VID01… table with file paths and licences."
          }
          className={`${field} min-h-[140px] font-mono text-xs`}
        />
      </div>
      )}
      {!def.doc && (
        <p className="text-xs text-zinc-400">
          {SECTION_HINTS[stage] ?? ""}{" "}
          <Saved state={state} />
        </p>
      )}
      <AssetsPanel ctx={{ contentId: content.id, slug: content.slug, versionId: version.id }} assets={assets} kinds={def.kinds} reload={reload} />
    </div>
  );
}

/** What each file-only section is for, shown above its files. */
const SECTION_HINTS: Partial<Record<StageId, string>> = {
  video: "Stock, AI-generated or archival clips (VID01…). They land in public/<slug>/. Slots for the VID rows of media.md are created here.",
  thumbnail: "Art for the YouTube thumbnail. It lands in public/<slug>/thumbnail/.",
  reference: "Watch-only style references. They go to videos/<slug>/reference/ and are never rendered.",
  music: "The track under the voice. One file becomes public/<slug>/music.mp3; note its licence and the credit line for the description.",
  sfx: "Transition whooshes, stamps, paper tears. They go to public/<slug>/sfx/. Note each licence.",
  document: "PDFs, research notes, licences. They go to videos/<slug>/.",
  other: "Anything else the video needs. It lands in public/<slug>/ unless you change the path.",
};

/* --------------------------------------------------------------- published */

type PublishedData = { youtubeUrl: string; publishedAt: string; doc: string };

function PublishedEditor({ content, version, onVersionSaved }: EditorProps & { version: StageVersion }) {
  const { draft, set, state } = useVersionDraft<PublishedData>(content.id, version, onVersionSaved);
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Saved state={state} />
      </div>
      <div className="grid sm:grid-cols-[1fr_200px] gap-3">
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">YouTube link</span>
          <input className={field} value={draft.youtubeUrl ?? ""} onChange={(e) => set({ youtubeUrl: e.target.value })} placeholder="https://youtu.be/…" />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400">Published on</span>
          <input type="date" className={field} value={draft.publishedAt ?? ""} onChange={(e) => set({ publishedAt: e.target.value })} />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-xs text-zinc-400">youtube.md: title, description, chapters, credits, hashtags</span>
        <textarea className={`${field} min-h-[50vh] font-mono text-xs`} value={draft.doc ?? ""} onChange={(e) => set({ doc: e.target.value })} />
      </label>
    </div>
  );
}

/* ------------------------------------------------------------------- ready */

function ReadyPanel({ content, onDownload, goTo }: EditorProps) {
  const checks = useMemo(() => {
    const cur = (stage: string) => content.versions.find((v) => v.stage === stage && v.isCurrent);
    const script = cur("script");
    const sections = ((script?.data?.sections ?? []) as ScriptSection[]).filter((s) => s.name);
    const words = sections.reduce((n, s) => n + countWords(s.text ?? ""), 0);
    const empty = sections.filter((s) => !s.text?.trim()).map((s) => s.name);
    const assetsV = cur("assets");
    const voiceV = cur("voice");
    const musicV = cur("music");
    const sfxV = cur("sfx");
    const assetsOf = (v?: StageVersion) => content.assets.filter((a) => a.versionId === v?.id);
    // Files from the current version of every section that holds files.
    const all = STAGES.filter((st) => st.kinds.length).flatMap((st) => assetsOf(cur(st.id)));
    const missing = all.filter((a) => a.source === "slot");
    const takes = assetsOf(voiceV).filter((a) => a.kind === "voiceover" && a.source !== "slot").length;
    const music = assetsOf(musicV).some((a) => a.kind === "music" && a.source !== "slot");
    const unverified = content.resources.filter((r) => r.status !== "verified").length;
    const sfx = assetsOf(sfxV).filter((a) => a.source !== "slot").length;
    const unlicensed = all.filter((a) => a.source !== "slot" && !a.licence?.trim() && a.kind !== "voiceover").length;
    const wpm = content.campaign.wordsPerMinute || 150;

    return [
      { ok: Boolean(cur("idea")), label: "Idea has a current version", go: "idea" as const },
      {
        ok: words > 0 && empty.length === 0,
        label: words ? `Script: ${words} words, about ${(words / wpm).toFixed(1)} min` : "Script is empty",
        detail: empty.length ? `Empty sections: ${empty.join(", ")}` : undefined,
        go: "script" as const,
      },
      {
        ok: content.resources.length > 0 && unverified === 0,
        label: `${content.resources.length} source${content.resources.length === 1 ? "" : "s"}, ${unverified} not verified`,
        go: "resources" as const,
      },
      { ok: Boolean(assetsV), label: assetsV ? `Images ${assetsV.name}: ${assetsOf(assetsV).length} items` : "Images not started", go: "assets" as const },
      {
        ok: takes > 0 && takes >= sections.length,
        label: voiceV ? `Voiceover ${voiceV.name}: ${takes} of ${sections.length} takes in` : "Voiceover not started",
        go: "voice" as const,
      },
      { ok: music, label: music ? "Background music added" : "No background music yet", go: "music" as const },
      { ok: sfx > 0, label: sfx ? `${sfx} sound effect${sfx === 1 ? "" : "s"}` : "No sound effects yet", go: "sfx" as const },
      { ok: missing.length === 0, label: missing.length ? `${missing.length} items still to source` : "Nothing left to source", detail: missing.map((a) => a.code || a.label).join(", ") || undefined, go: "assets" as const },
      { ok: unlicensed === 0, label: unlicensed ? `${unlicensed} files have no licence note` : "Every file has a licence note", go: "assets" as const },
    ];
  }, [content]);

  const versionsUsed = STAGES.filter((s) => s.id !== "ready").map((s) => ({
    stage: s,
    v: content.versions.find((v) => v.stage === s.id && v.isCurrent),
  }));
  const done = checks.filter((c) => c.ok).length;

  return (
    <div className="grid xl:grid-cols-[1fr_280px] gap-5 items-start">
      <ul className="rounded-2xl border border-zinc-800 bg-zinc-900/40 divide-y divide-zinc-800">
        {checks.map((c, i) => (
          <li key={i} className="flex items-start gap-3 p-3">
            <NumberBadge n={i + 1} />
            {c.ok ? <CircleCheck className="w-5 h-5 text-emerald-500 shrink-0" /> : <CircleAlert className="w-5 h-5 text-amber-400 shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className="text-sm">{c.label}</p>
              {c.detail && <p className="text-[11px] text-zinc-500 truncate">{c.detail}</p>}
            </div>
            <button onClick={() => goTo(c.go)} className="text-xs text-zinc-400 hover:text-white cursor-pointer">
              Open
            </button>
          </li>
        ))}
      </ul>
      <aside className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3">
        <p className="text-sm font-semibold">
          {done} of {checks.length} checks pass
        </p>
        <div className="space-y-1 text-xs">
          <p className="text-zinc-400">The zip uses these versions:</p>
          {versionsUsed.map(({ stage, v }, i) => (
            <p key={stage.id} className="flex justify-between">
              <span className="text-zinc-500">
                <span className="tabular-nums text-zinc-600">{i + 1}.</span> {stage.label}
              </span>
              <span className={v ? "text-zinc-200" : "text-zinc-600"}>{v?.name ?? "none"}</span>
            </p>
          ))}
        </div>
        <button onClick={onDownload} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 text-black font-semibold px-4 py-2.5 text-sm cursor-pointer">
          <Download className="w-4 h-4" /> Download zip
        </button>
        <p className="text-[11px] text-zinc-500">Unzip it in the root of the video project. Missing items are listed in production-checklist.md.</p>
      </aside>
    </div>
  );
}
