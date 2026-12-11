"use client";

import React, { useRef, useState } from "react";
import { toast } from "sonner";
import {
  Upload,
  Link2,
  Trash2,
  ExternalLink,
  Download,
  Loader2,
  ImageIcon,
  Film,
  Music,
  FileQuestion,
  Pencil,
  Check,
  X,
  Plus,
} from "lucide-react";
import { ASSET_KINDS, SLUG_TOKEN, defaultAssetPath, formatBytes, resolveAssetPath, type AssetKind, errMessage } from "@/lib/production/paths";
import { api, fileUrl, uploadFile, type ProductionAsset } from "@/lib/production/client";
import { groupByDateNumbered } from "@/lib/production/dateGroups";
import { DateSectionHeader, NumberBadge } from "./DateSection";

/** Which content and stage version the panel edits. */
export interface AssetCtx {
  contentId: string;
  slug: string;
  versionId: string;
}

interface Props {
  ctx: AssetCtx;
  assets: ProductionAsset[];
  /** Asset kinds this stage holds (e.g. only music for Background music). */
  kinds: readonly string[];
  reload: () => Promise<unknown> | void;
}

/** Every asset grouped by kind, each kind with its own upload / link / slot controls. */
export default function AssetsPanel({ ctx, assets, kinds, reload }: Props) {
  const total = assets.length;
  const missing = assets.filter((a) => a.source === "slot").length;

  return (
    <div className="space-y-6">
      <p className="text-xs text-zinc-400">
        {total} assets{missing ? `, ${missing} still to source` : ""}. Paths are where each file lands when you unzip
        the download in the Remotion project root. <code className="text-zinc-300">{SLUG_TOKEN}</code> becomes{" "}
        <code className="text-zinc-300">{ctx.slug}</code>.
      </p>
      {ASSET_KINDS.filter((k) => kinds.includes(k.id)).map((k) => (
        <KindSection
          key={k.id}
          kind={k}
          ctx={ctx}
          items={assets.filter((a) => a.kind === k.id)}
          reload={reload}
        />
      ))}
    </div>
  );
}

type Kind = (typeof ASSET_KINDS)[number];

const FIELD = "w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-xs outline-none focus:border-amber-500/60";

function KindSection({
  kind,
  ctx,
  items,
  reload,
}: {
  kind: Kind;
  ctx: AssetCtx;
  items: ProductionAsset[];
  reload: Props["reload"];
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<{ name: string; pct: number }[]>([]);
  const [mode, setMode] = useState<null | "link" | "slot">(null);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [drag, setDrag] = useState(false);

  const uploadMany = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setUploads(list.map((f) => ({ name: f.name, pct: 0 })));
    let ok = 0;
    for (const [i, file] of list.entries()) {
      try {
        const key = await uploadFile(ctx.contentId, file, (pct) =>
          setUploads((u) => u.map((x, j) => (j === i ? { ...x, pct } : x)))
        );
        await api(`/api/production/${ctx.contentId}/assets`, {
          method: "POST",
          json: {
            versionId: ctx.versionId,
            kind: kind.id,
            source: "upload",
            r2Key: key,
            fileName: file.name,
            mimeType: file.type,
            size: file.size,
            label: file.name.replace(/\.[^.]+$/, ""),
          },
        });
        ok++;
      } catch (e) {
        toast.error(`${file.name}: ${errMessage(e)}`);
      }
    }
    setUploads([]);
    if (ok) toast.success(`Uploaded ${ok} file${ok > 1 ? "s" : ""}`);
    await reload();
  };

  const addLinkOrSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(`/api/production/${ctx.contentId}/assets`, {
        method: "POST",
        json:
          mode === "link"
            ? { versionId: ctx.versionId, kind: kind.id, source: "link", url: url.trim(), label: label.trim() || undefined }
            : { versionId: ctx.versionId, kind: kind.id, source: "slot", label: label.trim() },
      });
      setUrl("");
      setLabel("");
      setMode(null);
      await reload();
    } catch (err) {
      toast.error(errMessage(err));
    }
  };

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        uploadMany(e.dataTransfer.files);
      }}
      className={`rounded-2xl border p-4 transition-colors ${
        drag ? "border-amber-400 bg-amber-400/5" : "border-zinc-800 bg-zinc-900/30"
      }`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-sm">
            {kind.label} <span className="text-zinc-500 font-normal">({items.length})</span>
          </h3>
          <p className="text-[11px] text-zinc-500">{kind.hint} · drop files here</p>
        </div>
        <div className="flex gap-1.5">
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={kind.accept}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) uploadMany(e.target.files);
              e.target.value = "";
            }}
          />
          <SmallButton onClick={() => fileInput.current?.click()} icon={<Upload className="w-3.5 h-3.5" />}>
            Upload
          </SmallButton>
          <SmallButton onClick={() => setMode(mode === "link" ? null : "link")} icon={<Link2 className="w-3.5 h-3.5" />}>
            Link
          </SmallButton>
          <SmallButton onClick={() => setMode(mode === "slot" ? null : "slot")} icon={<Plus className="w-3.5 h-3.5" />}>
            To source
          </SmallButton>
        </div>
      </header>

      {mode && (
        <form onSubmit={addLinkOrSlot} className="mt-3 flex flex-col sm:flex-row gap-2">
          {mode === "link" && (
            <input
              autoFocus
              required
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://… (direct file links are bundled in the zip; pages are listed)"
              className="flex-[2] bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm outline-none"
            />
          )}
          <input
            autoFocus={mode === "slot"}
            required={mode === "slot"}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={mode === "slot" ? "What is needed, e.g. Whoosh for section cards" : "Label (optional)"}
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm outline-none"
          />
          <button className="rounded-lg bg-white text-black text-sm font-semibold px-4 py-2 cursor-pointer">Add</button>
        </form>
      )}

      {uploads.length > 0 && (
        <ul className="mt-3 space-y-1">
          {uploads.map((u, i) => (
            <li key={i} className="text-xs text-zinc-400 flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span className="truncate flex-1">{u.name}</span>
              <span className="w-24 h-1.5 rounded bg-zinc-800 overflow-hidden">
                <span className="block h-full bg-amber-400" style={{ width: `${u.pct}%` }} />
              </span>
              <span className="w-8 text-right">{u.pct}%</span>
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        // Date sections by when each file or slot was added; numbers run across sections.
        <div className="mt-3 space-y-4">
          {groupByDateNumbered(items, (a) => a.createdAt).map((section) => (
            <div key={section.label} className="space-y-1">
              <DateSectionHeader label={section.label} count={section.items.length} noun="file" />
              <ul className="divide-y divide-zinc-800/80">
                {section.items.map(({ item: a, n }) => (
                  <AssetRow key={a.id} n={n} asset={a} ctx={ctx} reload={reload} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function AssetRow({ n, asset: a, ctx, reload }: { n: number; asset: ProductionAsset; ctx: AssetCtx; reload: Props["reload"] }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [form, setForm] = useState({ label: a.label, path: a.path, licence: a.licence ?? "", code: a.code ?? "" });
  const replaceInput = useRef<HTMLInputElement>(null);
  const href = fileUrl(a);
  const endpoint = `/api/production/${ctx.contentId}/assets/${a.id}`;

  const patch = async (json: Record<string, unknown>) => {
    try {
      await api(endpoint, { method: "PATCH", json });
      await reload();
      return true;
    } catch (e) {
      toast.error(errMessage(e));
      return false;
    }
  };

  const attach = async (file: File) => {
    setBusy(0);
    try {
      const key = await uploadFile(ctx.contentId, file, setBusy);
      // A slot keeps its planned path (e.g. from media.md); a fresh upload follows the file name.
      const keepPath = a.source === "slot" || a.path !== defaultAssetPath(a.kind as AssetKind, a.fileName ?? a.label);
      await patch({
        r2Key: key,
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        ...(keepPath ? {} : { path: defaultAssetPath(a.kind as AssetKind, file.name) }),
      });
      toast.success(a.source === "slot" ? "File attached" : "File replaced");
    } finally {
      setBusy(null);
    }
  };

  const del = async () => {
    if (!confirm(`Remove "${a.label}"${a.r2Key ? " and delete its uploaded file" : ""}?`)) return;
    await api(endpoint, { method: "DELETE" }).catch((e) => toast.error(errMessage(e)));
    await reload();
  };

  const kindIcon = a.kind === "image" || a.kind === "thumbnail" ? ImageIcon : a.kind === "video" || a.kind === "reference" ? Film : ["voiceover", "music", "sfx"].includes(a.kind) ? Music : FileQuestion;
  const Icon = kindIcon;
  const isImage = (a.mimeType ?? "").startsWith("image/") || /\.(jpe?g|png|webp|gif)$/i.test(a.fileName ?? "");
  const isAudio = (a.mimeType ?? "").startsWith("audio/") || /\.(wav|mp3|m4a|ogg|aac)$/i.test(a.fileName ?? "");

  return (
    <li className="py-3 flex gap-3">
      <NumberBadge n={n} className="mt-5" />
      <div className="w-16 h-16 shrink-0 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center">
        {href && isImage && a.source === "upload" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={href} alt={a.label} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <Icon className={`w-6 h-6 ${a.source === "slot" ? "text-amber-500/60" : "text-zinc-600"}`} />
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        {editing ? (
          <div className="grid sm:grid-cols-[90px_1fr] gap-1.5">
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="IMG01" className={FIELD} />
            <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Label" className={FIELD} />
            <span className="text-[11px] text-zinc-500 self-center">Path</span>
            <input value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} className={`${FIELD} font-mono`} />
            <span className="text-[11px] text-zinc-500 self-center">Licence</span>
            <input
              value={form.licence}
              onChange={(e) => setForm({ ...form, licence: e.target.value })}
              placeholder="e.g. Wikimedia, CC BY 3.0, credit Mgpa"
              className={FIELD}
            />
            <div className="sm:col-start-2 flex gap-1.5">
              <button
                onClick={async () => (await patch(form)) && setEditing(false)}
                className="inline-flex items-center gap-1 rounded-md bg-white text-black text-xs font-semibold px-2.5 py-1 cursor-pointer"
              >
                <Check className="w-3 h-3" /> Save
              </button>
              <button onClick={() => setEditing(false)} className="inline-flex items-center gap-1 rounded-md border border-zinc-700 text-xs px-2.5 py-1 cursor-pointer">
                <X className="w-3 h-3" /> Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm font-medium flex items-center gap-2 min-w-0">
              {a.code && <span className="text-[10px] font-mono rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">{a.code}</span>}
              <span className="truncate">{a.label}</span>
              <SourceBadge source={a.source} />
            </p>
            <p className="text-[11px] font-mono text-zinc-500 truncate" title={resolveAssetPath(a.path, ctx.slug)}>
              {resolveAssetPath(a.path, ctx.slug)}
              {a.size ? ` · ${formatBytes(a.size)}` : ""}
            </p>
            {a.source === "link" && a.url && <p className="text-[11px] text-sky-400 truncate">{a.url}</p>}
            {a.licence && <p className="text-[11px] text-zinc-400 truncate">Licence: {a.licence}</p>}
            {href && isAudio && a.source === "upload" && <audio controls preload="none" src={href} className="h-8 w-full max-w-sm mt-1" />}
            {busy !== null && (
              <p className="text-[11px] text-amber-300 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Uploading {busy}%
              </p>
            )}
          </>
        )}
      </div>

      {!editing && (
        <div className="flex items-start gap-1 shrink-0">
          <input
            ref={replaceInput}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) attach(f).catch((err) => toast.error(errMessage(err)));
              e.target.value = "";
            }}
          />
          <IconButton title={a.source === "slot" ? "Attach file" : "Replace file"} onClick={() => replaceInput.current?.click()}>
            <Upload className="w-4 h-4" />
          </IconButton>
          {href && (
            <IconButton title="Open" href={href}>
              <ExternalLink className="w-4 h-4" />
            </IconButton>
          )}
          {a.source === "upload" && (
            <IconButton title="Download" href={fileUrl(a, true)!}>
              <Download className="w-4 h-4" />
            </IconButton>
          )}
          <IconButton
            title="Edit"
            onClick={() => {
              setForm({ label: a.label, path: a.path, licence: a.licence ?? "", code: a.code ?? "" });
              setEditing(true);
            }}
          >
            <Pencil className="w-4 h-4" />
          </IconButton>
          <IconButton title="Remove" onClick={del} danger>
            <Trash2 className="w-4 h-4" />
          </IconButton>
        </div>
      )}
    </li>
  );
}

function SourceBadge({ source }: { source: ProductionAsset["source"] }) {
  const map = {
    upload: ["Uploaded", "text-emerald-400 border-emerald-500/30"],
    link: ["Link", "text-sky-400 border-sky-500/30"],
    slot: ["To source", "text-amber-400 border-amber-500/30"],
  } as const;
  const [text, cls] = map[source] ?? map.slot;
  return <span className={`text-[10px] rounded border px-1.5 py-0.5 shrink-0 ${cls}`}>{text}</span>;
}

function SmallButton({ children, icon, onClick }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-amber-500/50 hover:text-white cursor-pointer"
    >
      {icon} {children}
    </button>
  );
}

function IconButton({
  children,
  title,
  onClick,
  href,
  danger,
}: {
  children: React.ReactNode;
  title: string;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
}) {
  const cls = `p-1.5 rounded-md text-zinc-500 hover:bg-zinc-800 ${danger ? "hover:text-red-400" : "hover:text-white"} cursor-pointer`;
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" title={title} className={cls}>
      {children}
    </a>
  ) : (
    <button type="button" title={title} onClick={onClick} className={cls}>
      {children}
    </button>
  );
}
