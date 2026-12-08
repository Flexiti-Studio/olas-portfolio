"use client";

import React, { useState } from "react";
import {
  X,
  Sunrise,
  Sun,
  Moon,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Loader2,
  RefreshCw,
  Check,
  Pencil,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from "lucide-react";
import Level3DIllustration from "@/components/admin/paths/Level3DIllustration";
import {
  DayRoutineSchedule,
  formatTime12h,
  ROUTINE_DAYS,
  RoutineCustomOrderMap,
  RoutineDay,
  RoutineItem,
  RoutinePeriod,
} from "@/lib/routine/routineData";

interface DayRoutineModalProps {
  day: RoutineDay;
  schedule: DayRoutineSchedule;
  customOrder: RoutineCustomOrderMap;
  isToday: boolean;
  saving: boolean;
  onClose: () => void;
  onAddItem: (dayId: string, period: RoutinePeriod, item: Omit<RoutineItem, "id" | "completed">) => void;
  onToggleItem: (dayId: string, period: RoutinePeriod, itemId: string) => void;
  onDeleteItem: (dayId: string, period: RoutinePeriod, itemId: string) => void;
  onEditItem: (
    dayId: string,
    period: RoutinePeriod,
    itemId: string,
    updates: { title: string; time: string; endTime?: string }
  ) => void;
  onReorderItem: (
    dayId: string,
    period: RoutinePeriod,
    itemId: string,
    direction: "up" | "down"
  ) => void;
  onSortByTime: (dayId: string, period: RoutinePeriod) => void;
  onCopyFromDay: (targetDayId: string, sourceDayId: string) => void;
  onSyncToDays: (sourceDayId: string, targetDayIds: string[]) => void;
}

const PERIOD_META: Array<{
  key: RoutinePeriod;
  label: string;
  defaultStart: string;
  defaultEnd: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
    {
      key: "morning",
      label: "Morning",
      defaultStart: "06:30",
      defaultEnd: "07:30",
      icon: Sunrise,
      accent: "text-amber-400",
    },
    {
      key: "afternoon",
      label: "Afternoon",
      defaultStart: "13:00",
      defaultEnd: "14:00",
      icon: Sun,
      accent: "text-sky-400",
    },
    {
      key: "evening",
      label: "Evening",
      defaultStart: "19:30",
      defaultEnd: "20:30",
      icon: Moon,
      accent: "text-indigo-400",
    },
  ];

export default function DayRoutineModal({
  day,
  schedule,
  customOrder,
  isToday,
  saving,
  onClose,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onEditItem,
  onReorderItem,
  onSortByTime,
  onCopyFromDay,
  onSyncToDays,
}: DayRoutineModalProps) {
  const [activePeriod, setActivePeriod] = useState<RoutinePeriod>("morning");
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("06:30");
  const [endTime, setEndTime] = useState("");
  const [copySourceId, setCopySourceId] = useState("");
  const [syncTargets, setSyncTargets] = useState<string[]>([]);
  const [syncDoneMessage, setSyncDoneMessage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editStartTime, setEditStartTime] = useState("");
  const [editEndTime, setEditEndTime] = useState("");

  const handlePeriodChange = (period: RoutinePeriod) => {
    setActivePeriod(period);
    setEditingId(null);
    const meta = PERIOD_META.find((p) => p.key === period);
    if (meta) {
      setStartTime(meta.defaultStart);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startTime) return;
    onAddItem(day.id, activePeriod, {
      title: title.trim(),
      time: startTime,
      endTime: endTime.trim() || undefined,
    });
    setTitle("");
    setEndTime("");
  };

  const startEditing = (item: RoutineItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditStartTime(item.time);
    setEditEndTime(item.endTime || "");
  };

  const saveEdit = (itemId: string) => {
    if (!editTitle.trim() || !editStartTime) return;
    onEditItem(day.id, activePeriod, itemId, {
      title: editTitle.trim(),
      time: editStartTime,
      endTime: editEndTime.trim() || undefined,
    });
    setEditingId(null);
  };

  const rawItems = schedule[activePeriod] || [];
  const isCustomOrdered = Boolean(customOrder[`${day.id}:${activePeriod}`]);
  const currentItems = isCustomOrdered
    ? rawItems
    : [...rawItems].sort((a, b) => a.time.localeCompare(b.time));

  const totalDayTasks =
    schedule.morning.length + schedule.afternoon.length + schedule.evening.length;
  const completedDayTasks = [...schedule.morning, ...schedule.afternoon, ...schedule.evening].filter(
    (i) => i.completed
  ).length;

  const modelVariant = ((day.dayNumber - 1) % 4) + 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full" style={{ backgroundColor: day.color }} />

        {/* Header */}
        <div className="px-5 sm:px-7 py-5 border-b border-zinc-800/80 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-xs font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full border"
                style={{
                  color: day.color,
                  borderColor: `${day.color}55`,
                  backgroundColor: `${day.color}18`,
                }}
              >
                Day 0{day.dayNumber} — {day.label}
              </span>
              {isToday && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Today
                </span>
              )}
              {saving && (
                <span className="text-[11px] text-zinc-400 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Saving...
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {day.label} Routine Setup
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Schedule your Morning, Afternoon, and Evening blocks with exact times. ({completedDayTasks}/{totalDayTasks} done)
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors shrink-0"
            aria-label="Close routine modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6">
          {/* 3D Day Emblem + Copy Day Utility */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-center bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-4">
            <div className="sm:col-span-2 flex flex-col items-center justify-center">
              <Level3DIllustration
                levelNumber={modelVariant}
                color={day.color}
                size="lg"
                interactive
                isActive={isToday}
              />
              <span className="text-[10px] text-zinc-500 font-mono">
                Drag 3D emblem to inspect
              </span>
            </div>

            <div className="sm:col-span-3 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                {PERIOD_META.map((p) => {
                  const Icon = p.icon;
                  return (
                    <div
                      key={p.key}
                      className="p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80"
                    >
                      <Icon className={`w-4 h-4 mx-auto mb-1 ${p.accent}`} />
                      <div className="text-xs font-semibold text-white">
                        {schedule[p.key].length}
                      </div>
                      <div className="text-[10px] text-zinc-400">{p.label}</div>
                    </div>
                  );
                })}
              </div>

              {/* Copy routine from another day */}
              <div className="flex items-center gap-2 pt-1">
                <select
                  value={copySourceId}
                  onChange={(e) => setCopySourceId(e.target.value)}
                  className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-300 focus:outline-none"
                >
                  <option value="">Copy schedule from another day...</option>
                  {ROUTINE_DAYS.filter((d) => d.id !== day.id).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!copySourceId}
                  onClick={() => {
                    if (copySourceId) {
                      onCopyFromDay(day.id, copySourceId);
                      setCopySourceId("");
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs font-medium text-white flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </button>
              </div>

              {/* Sync current day to other days */}
              <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-zinc-300 flex items-center gap-1.5">
                    <RefreshCw className="w-3 h-3" style={{ color: day.color }} />
                    <span>Sync {day.label}&apos;s routine to other days</span>
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() =>
                        setSyncTargets(
                          ROUTINE_DAYS.filter(
                            (d) => d.id !== day.id && d.dayNumber <= 5
                          ).map((d) => d.id)
                        )
                      }
                      className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                    >
                      Weekdays
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSyncTargets(
                          ROUTINE_DAYS.filter((d) => d.id !== day.id).map((d) => d.id)
                        )
                      }
                      className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                    >
                      All Days
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ROUTINE_DAYS.filter((d) => d.id !== day.id).map((d) => {
                    const selected = syncTargets.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setSyncTargets((prev) =>
                            prev.includes(d.id)
                              ? prev.filter((id) => id !== d.id)
                              : [...prev, d.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-all ${selected
                          ? "text-white border-transparent shadow-sm"
                          : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                          }`}
                        style={selected ? { backgroundColor: d.color } : undefined}
                      >
                        {d.code}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={syncTargets.length === 0 || totalDayTasks === 0}
                    onClick={() => {
                      onSyncToDays(day.id, syncTargets);
                      const count = syncTargets.length;
                      setSyncTargets([]);
                      setSyncDoneMessage(`Synced to ${count} ${count === 1 ? "day" : "days"}!`);
                      setTimeout(() => setSyncDoneMessage(""), 3000);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 transition-opacity hover:opacity-90 disabled:opacity-40"
                    style={{ backgroundColor: day.color }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      Sync to {syncTargets.length > 0 ? `${syncTargets.length} Selected` : "Other Days"}
                    </span>
                  </button>

                  {syncDoneMessage && (
                    <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      {syncDoneMessage}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Morning / Afternoon / Evening Tabs */}
          <div className="grid grid-cols-3 gap-2 p-1.5 bg-zinc-900 rounded-2xl border border-zinc-800">
            {PERIOD_META.map((p) => {
              const Icon = p.icon;
              const isSelected = activePeriod === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handlePeriodChange(p.key)}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all ${isSelected
                    ? "bg-zinc-800 text-white shadow-md border border-zinc-700"
                    : "text-zinc-400 hover:text-zinc-200"
                    }`}
                >
                  <Icon className={`w-4 h-4 ${isSelected ? p.accent : ""}`} />
                  <span>{p.label}</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-zinc-950 text-zinc-400">
                    {schedule[p.key].length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Add Routine Item Form with Time Setting */}
          <form
            onSubmit={handleSubmit}
            className="p-4 rounded-2xl bg-zinc-900/50 border border-zinc-800 space-y-3"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Add {activePeriod} routine item
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-zinc-400 mb-1">Start Time *</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-zinc-600"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[10px] text-zinc-400 mb-1">End Time (opt.)</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-zinc-600"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-[10px] text-zinc-400 mb-1">Routine Activity *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={`e.g. ${activePeriod === "morning"
                      ? "Workout & Cold Shower"
                      : activePeriod === "afternoon"
                        ? "Deep Work Block"
                        : "Reading & Journaling"
                      }`}
                    className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-600"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1 shrink-0 transition-opacity hover:opacity-90"
                    style={{ backgroundColor: day.color }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Scheduled Items List */}
          <div className="space-y-2.5">
            {currentItems.length > 1 && (
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] text-zinc-500">
                  Use arrows to rearrange or click edit to update time &amp; title
                </span>
                <button
                  type="button"
                  onClick={() => onSortByTime(day.id, activePeriod)}
                  className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 transition-colors"
                >
                  <ArrowUpDown className="w-3 h-3" />
                  <span>Sort by time</span>
                </button>
              </div>
            )}

            {currentItems.length === 0 ? (
              <div className="py-10 text-center bg-zinc-900/30 border border-dashed border-zinc-800 rounded-2xl">
                <Clock className="w-7 h-7 text-zinc-600 mx-auto mb-2" />
                <p className="text-xs text-zinc-400">
                  No {activePeriod} routine items set for {day.label} yet.
                </p>
              </div>
            ) : (
              currentItems.map((item, idx) => {
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-2xl border transition-all ${item.completed
                      ? "bg-emerald-500/10 border-emerald-500/30"
                      : "bg-zinc-900/60 border-zinc-800 hover:border-zinc-700"
                      }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] text-zinc-400 mb-1">Start</label>
                            <input
                              type="time"
                              value={editStartTime}
                              onChange={(e) => setEditStartTime(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] text-zinc-400 mb-1">End</label>
                            <input
                              type="time"
                              value={editEndTime}
                              onChange={(e) => setEditEndTime(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-6">
                            <label className="block text-[10px] text-zinc-400 mb-1">Activity</label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none"
                              autoFocus
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(item.id)}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1"
                            style={{ backgroundColor: day.color }}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleItem(day.id, activePeriod, item.id)}
                          className="flex items-center gap-3 text-left flex-1 min-w-0"
                        >
                          {item.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-zinc-500 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800"
                                style={{ color: day.color }}
                              >
                                {formatTime12h(item.time)}
                                {item.endTime ? ` – ${formatTime12h(item.endTime)}` : ""}
                              </span>
                              <span
                                className={`text-sm font-medium truncate ${item.completed ? "line-through text-zinc-400" : "text-zinc-100"
                                  }`}
                              >
                                {item.title}
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderItem(day.id, activePeriod, item.id, "up")}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === currentItems.length - 1}
                            onClick={() => onReorderItem(day.id, activePeriod, item.id, "down")}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditing(item)}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-sky-400 hover:bg-zinc-800 transition-colors"
                            title="Edit item"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(day.id, activePeriod, item.id)}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
                            title="Delete item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

