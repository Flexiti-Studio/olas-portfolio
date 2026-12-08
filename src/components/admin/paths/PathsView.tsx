"use client";

import React, { useEffect, useState } from "react";
import {
  GitBranch,
  ArrowRight,
  AlertTriangle,
  ArrowLeftRight,
  StickyNote,
  CheckCircle2,
  Flag,
  Loader2,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import {
  INCOME_JAIL_LEVELS,
  US_TO_NIGERIA_SWAPS,
  NIGERIA_CAUTIONS,
  PathLevel,
} from "@/lib/paths/incomeJailData";
import type { PathNote, PathProgressState } from "@/app/api/admin/paths/route";
import Level3DIllustration from "./Level3DIllustration";
import LevelDetailModal from "./LevelDetailModal";

export default function PathsView() {
  const [state, setState] = useState<PathProgressState>({
    currentLevelId: "level-1",
    completedActions: {},
    notesByLevel: {},
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState<PathLevel | null>(null);

  useEffect(() => {
    async function fetchState() {
      try {
        setLoading(true);
        const res = await fetch("/api/admin/paths");
        if (res.ok) {
          const data = (await res.json()) as PathProgressState;
          setState(data);
        }
      } catch (err) {
        console.error("Failed to load paths progress:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchState();
  }, []);

  const persistState = async (nextState: PathProgressState) => {
    setState(nextState);
    setSaving(true);
    try {
      await fetch("/api/admin/paths", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextState),
      });
    } catch (err) {
      console.error("Failed to save paths state:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleSetCurrentLevel = (levelId: string) => {
    persistState({
      ...state,
      currentLevelId: levelId,
    });
  };

  const handleToggleAction = (levelId: string, actionIndex: number) => {
    const key = `${levelId}:${actionIndex}`;
    const nextCompleted = {
      ...state.completedActions,
      [key]: !state.completedActions[key],
    };
    persistState({
      ...state,
      completedActions: nextCompleted,
    });
  };

  const handleAddNote = async (levelId: string, content: string) => {
    const newNote: PathNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      content,
      createdAt: new Date().toISOString(),
    };
    const existing = state.notesByLevel[levelId] || [];
    await persistState({
      ...state,
      notesByLevel: {
        ...state.notesByLevel,
        [levelId]: [newNote, ...existing],
      },
    });
  };

  const handleDeleteNote = async (levelId: string, noteId: string) => {
    const existing = state.notesByLevel[levelId] || [];
    await persistState({
      ...state,
      notesByLevel: {
        ...state.notesByLevel,
        [levelId]: existing.filter((n) => n.id !== noteId),
      },
    });
  };

  const totalActions = INCOME_JAIL_LEVELS.reduce((sum, lvl) => sum + lvl.actions.length, 0);
  const completedTotal = INCOME_JAIL_LEVELS.reduce(
    (sum, lvl) =>
      sum + lvl.actions.filter((_, idx) => state.completedActions[`${lvl.id}:${idx}`]).length,
    0
  );

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-800 pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium">
            <GitBranch className="w-3.5 h-3.5" />
            <span>Life &amp; Wealth Progression</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Paths — Nigerian &quot;Income Jail&quot; Levels
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
            The naira thresholds below are scaled to local income levels, not a straight dollar conversion. Adjust them to your situation. Click any level to inspect its 3D emblem, checklist, and personal notes.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading progress...</span>
            </div>
          ) : (
            <div className="px-4 py-2.5 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <div className="text-xs">
                <span className="text-zinc-400">Overall Actions: </span>
                <span className="font-bold text-white">
                  {completedTotal}/{totalActions}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Linked Path Container (Horizontal on BOTH Desktop and Mobile) */}
      <section className="bg-zinc-900/50 border border-zinc-800/90 rounded-3xl p-4 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Progression Roadmap (Click any level)
          </span>
          <span className="text-[11px] text-zinc-500 md:hidden flex items-center gap-1">
            <span>Swipe horizontally</span>
            <ArrowRight className="w-3 h-3" />
          </span>
        </div>

        <div className="w-full overflow-x-auto pb-4 touch-pan-x">
          <div className="flex flex-row flex-nowrap items-center justify-between min-w-[780px] lg:min-w-full px-2 py-4">
            {INCOME_JAIL_LEVELS.map((level, idx) => {
              const isCurrent = state.currentLevelId === level.id;
              const notesCount = (state.notesByLevel[level.id] || []).length;
              const doneCount = level.actions.filter(
                (_, aIdx) => state.completedActions[`${level.id}:${aIdx}`]
              ).length;
              const nextLevel = INCOME_JAIL_LEVELS[idx + 1];

              return (
                <React.Fragment key={level.id}>
                  {/* Level Node */}
                  <button
                    type="button"
                    onClick={() => setSelectedLevel(level)}
                    className="group flex flex-col items-center text-center focus:outline-none shrink-0 w-[165px] sm:w-[190px] transition-transform duration-200 hover:-translate-y-1"
                  >
                    {/* Top Stage Label */}
                    <div
                      className="text-[11px] sm:text-xs font-extrabold tracking-wider uppercase mb-3 flex items-center gap-1.5"
                      style={{ color: level.color }}
                    >
                      <span>
                        LEVEL {level.levelNumber} - {level.stage}
                      </span>
                    </div>

                    {/* Outer Concentric Ring + 3D Canvas */}
                    <div
                      className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full p-1.5 transition-all duration-300"
                      style={{
                        border: `5px solid ${level.color}`,
                        boxShadow: isCurrent
                          ? `0 0 28px ${level.glowColor}, inset 0 0 18px ${level.glowColor}`
                          : `0 10px 25px rgba(0,0,0,0.45)`,
                      }}
                    >
                      {/* Current Level Flag */}
                      {isCurrent && (
                        <div
                          className="absolute -top-2.5 -right-1 z-20 px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-md flex items-center gap-1"
                          style={{ backgroundColor: level.color }}
                        >
                          <Flag className="w-2.5 h-2.5" />
                          <span>YOU</span>
                        </div>
                      )}

                      {/* Inner White/Dark Contrast Disc */}
                      <div
                        className="w-full h-full rounded-full bg-zinc-950/95 border-2 flex flex-col items-center justify-center relative overflow-hidden"
                        style={{ borderColor: `${level.color}88` }}
                      >
                        {/* 3D Three.js Canvas */}
                        <div className="w-20 h-20 sm:w-22 sm:h-22 -mt-2">
                          <Level3DIllustration
                            levelNumber={level.levelNumber}
                            color={level.color}
                            size="sm"
                            isActive={isCurrent}
                          />
                        </div>

                        {/* Number Badge */}
                        <span
                          className="text-lg sm:text-xl font-black leading-none -mt-1 tracking-tight"
                          style={{ color: level.color }}
                        >
                          {level.code}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Threshold & Title */}
                    <div className="mt-3.5 space-y-1">
                      <div className="text-xs font-mono font-bold text-white px-2.5 py-0.5 rounded-full bg-zinc-800/90 border border-zinc-700/80 inline-block">
                        {level.threshold}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-zinc-200 group-hover:text-white transition-colors">
                        {level.code} | {level.title}
                      </div>

                      {/* Mini Status Pills */}
                      <div className="flex items-center justify-center gap-2 pt-1 text-[10px] text-zinc-400">
                        <span className="px-1.5 py-0.5 rounded bg-zinc-800/70">
                          {doneCount}/{level.actions.length} steps
                        </span>
                        {notesCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 flex items-center gap-1">
                            <StickyNote className="w-2.5 h-2.5" />
                            {notesCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Horizontal Connector Link to Next Level */}
                  {nextLevel && (
                    <div
                      className="flex items-center justify-center shrink-0 w-14 sm:w-20 lg:flex-1 lg:max-w-[110px] -mt-12 px-1"
                      aria-hidden="true"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: level.color }}
                      />
                      <div
                        className="flex-1 border-t-2 border-dashed mx-1"
                        style={{
                          borderImage: `linear-gradient(to right, ${level.color}, ${nextLevel.color}) 1`,
                        }}
                      />
                      <ChevronRight
                        className="w-4 h-4 -ml-2 shrink-0"
                        style={{ color: level.color }}
                      />
                      <ChevronRight
                        className="w-4 h-4 -ml-2.5 shrink-0"
                        style={{ color: nextLevel.color }}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </section>

      {/* US to Nigeria Swaps & Nigeria-Specific Cautions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* US to Nigeria Swaps */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">US to Nigeria Swaps</h2>
              <p className="text-xs text-zinc-400">
                Local equivalents for standard US personal finance vehicles
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {US_TO_NIGERIA_SWAPS.map((swap) => (
              <div
                key={swap.usTerm}
                className="p-3.5 rounded-2xl bg-zinc-950/70 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <span className="text-xs font-bold font-mono text-teal-300 px-2.5 py-1 rounded-lg bg-teal-500/10 border border-teal-500/20 self-start sm:self-center">
                  {swap.usTerm}
                </span>
                <div className="flex items-center gap-2 text-xs sm:text-sm text-zinc-200">
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0 hidden sm:block" />
                  <span>{swap.nigeriaEquivalent}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Nigeria-Specific Cautions */}
        <div className="bg-zinc-900/60 border border-amber-500/20 rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Nigeria-Specific Cautions</h2>
              <p className="text-xs text-zinc-400">
                Macro risks &amp; due diligence rules before committing capital
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {NIGERIA_CAUTIONS.map((caution, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/15 flex items-start gap-3"
              >
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">{caution}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Level Detail Popup Modal */}
      {selectedLevel && (
        <LevelDetailModal
          level={selectedLevel}
          isCurrentLevel={state.currentLevelId === selectedLevel.id}
          completedActions={state.completedActions}
          notes={state.notesByLevel[selectedLevel.id] || []}
          saving={saving}
          onClose={() => setSelectedLevel(null)}
          onSetCurrentLevel={handleSetCurrentLevel}
          onToggleAction={handleToggleAction}
          onAddNote={handleAddNote}
          onDeleteNote={handleDeleteNote}
        />
      )}
    </div>
  );
}

