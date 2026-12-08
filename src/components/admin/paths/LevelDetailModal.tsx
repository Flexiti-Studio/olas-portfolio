"use client";

import React, { useState } from "react";
import {
  X,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  StickyNote,
  Sparkles,
  Flag,
  Loader2,
} from "lucide-react";
import Level3DIllustration from "./Level3DIllustration";
import { PathLevel } from "@/lib/paths/incomeJailData";
import type { PathNote } from "@/app/api/admin/paths/route";

interface LevelDetailModalProps {
  level: PathLevel;
  isCurrentLevel: boolean;
  completedActions: Record<string, boolean>;
  notes: PathNote[];
  saving: boolean;
  onClose: () => void;
  onSetCurrentLevel: (levelId: string) => void;
  onToggleAction: (levelId: string, actionIndex: number) => void;
  onAddNote: (levelId: string, content: string) => Promise<void>;
  onDeleteNote: (levelId: string, noteId: string) => Promise<void>;
}

export default function LevelDetailModal({
  level,
  isCurrentLevel,
  completedActions,
  notes,
  saving,
  onClose,
  onSetCurrentLevel,
  onToggleAction,
  onAddNote,
  onDeleteNote,
}: LevelDetailModalProps) {
  const [noteInput, setNoteInput] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);

  const completedCount = level.actions.filter(
    (_, idx) => completedActions[`${level.id}:${idx}`]
  ).length;

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSubmittingNote(true);
    try {
      await onAddNote(level.id, noteInput.trim());
      setNoteInput("");
    } finally {
      setSubmittingNote(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Bar */}
        <div className="h-1.5 w-full" style={{ backgroundColor: level.color }} />

        {/* Header */}
        <div className="px-5 sm:px-7 py-5 border-b border-zinc-800/80 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-xs font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full border"
                style={{
                  color: level.color,
                  borderColor: `${level.color}55`,
                  backgroundColor: `${level.color}18`,
                }}
              >
                Level {level.levelNumber} — {level.stage}
              </span>
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-200">
                {level.threshold}
              </span>
              {isCurrentLevel && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <Flag className="w-3 h-3" />
                  Current Stage
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {level.title}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">{level.summary}</p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors shrink-0"
            aria-label="Close level details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6">
          {/* 3D Interactive Illustration + Quick Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-center bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-4">
            <div className="sm:col-span-2 flex flex-col items-center justify-center relative">
              <Level3DIllustration
                levelNumber={level.levelNumber}
                color={level.color}
                size="lg"
                interactive
                isActive={isCurrentLevel}
              />
              <span className="text-[10px] text-zinc-500 font-mono mt-1">
                Drag 3D emblem to inspect
              </span>
            </div>

            <div className="sm:col-span-3 space-y-3">
              <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                  <Sparkles className="w-3.5 h-3.5" style={{ color: level.color }} />
                  <span>Strategic Focus</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">{level.focusTip}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-xs text-zinc-400">
                  Checklist:{" "}
                  <span className="text-white font-semibold">
                    {completedCount}/{level.actions.length}
                  </span>{" "}
                  completed
                </div>

                {!isCurrentLevel && (
                  <button
                    onClick={() => onSetCurrentLevel(level.id)}
                    disabled={saving}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white transition-all flex items-center gap-1.5 shadow-lg disabled:opacity-50"
                    style={{ backgroundColor: level.color }}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Set as Current Level</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Level Action Steps */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Level {level.levelNumber} Action Plan
            </h3>
            <div className="space-y-2">
              {level.actions.map((action, idx) => {
                const key = `${level.id}:${idx}`;
                const isDone = Boolean(completedActions[key]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onToggleAction(level.id, idx)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                      isDone
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-100"
                        : "bg-zinc-900/60 border-zinc-800 hover:border-zinc-700 text-zinc-200"
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                    )}
                    <span className={`text-sm leading-relaxed ${isDone ? "line-through text-zinc-400" : ""}`}>
                      {action}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Personal Notes */}
          <div className="space-y-3 pt-2 border-t border-zinc-800/80">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <StickyNote className="w-4 h-4" style={{ color: level.color }} />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Personal Notes ({notes.length})
                </h3>
              </div>
              {saving && (
                <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Syncing...
                </span>
              )}
            </div>

            <form onSubmit={handleNoteSubmit} className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={`Add a note, milestone, or target for ${level.threshold}...`}
                className="flex-1 px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-600 resize-none"
              />
              <button
                type="submit"
                disabled={submittingNote || !noteInput.trim()}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40 shrink-0"
                style={{ backgroundColor: level.color }}
              >
                {submittingNote ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>Add Note</span>
              </button>
            </form>

            {notes.length === 0 ? (
              <p className="text-xs text-zinc-500 italic py-2">
                No notes yet for this level. Add your personal targets, platform picks, or reflections above.
              </p>
            ) : (
              <div className="space-y-2">
                {notes.map((note) => (
                  <div
                    key={note.id}
                    className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 flex items-start justify-between gap-3 group"
                  >
                    <div className="space-y-1">
                      <p className="text-sm text-zinc-200 whitespace-pre-wrap">{note.content}</p>
                      <p className="text-[10px] font-mono text-zinc-500">
                        {new Date(note.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(level.id, note.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition-colors shrink-0"
                      title="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

