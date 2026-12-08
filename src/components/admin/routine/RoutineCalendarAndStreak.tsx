"use client";

import React, { useMemo, useState } from "react";
import {
  Flame,
  Trophy,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Check,
} from "lucide-react";
import {
  computeRoutineStreak,
  getLocalDateKey,
  RoutineHistoryMap,
} from "@/lib/routine/routineData";

interface RoutineCalendarAndStreakProps {
  history: RoutineHistoryMap;
  todayCompleted: number;
  todayTotal: number;
}

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function RoutineCalendarAndStreak({
  history,
  todayCompleted,
  todayTotal,
}: RoutineCalendarAndStreakProps) {
  const now = new Date();
  const todayKey = getLocalDateKey(now);

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-indexed
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Merge live today's count so calendar & streak reflect live checkboxes immediately
  const liveHistory = useMemo<RoutineHistoryMap>(() => {
    return {
      ...history,
      [todayKey]: {
        completed: todayCompleted,
        total: todayTotal,
      },
    };
  }, [history, todayKey, todayCompleted, todayTotal]);

  const { currentStreak, bestStreak, totalCheckedDays } = useMemo(
    () => computeRoutineStreak(liveHistory, now),
    [liveHistory]
  );

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Build Monday-first calendar cells
  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert JS getDay() (0=Sun..6=Sat) to Mon-first index (0=Mon..6=Sun)
    const startOffset = (firstOfMonth.getDay() + 6) % 7;

    const cells: Array<{
      dateKey: string | null;
      dayNum: number | null;
    }> = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(viewYear, viewMonth, d);
      cells.push({
        dateKey: getLocalDateKey(dateObj),
        dayNum: d,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedRecord = liveHistory[selectedDateKey];

  return (
    <section className="space-y-4">
      {/* Streak Counter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-zinc-900/70 border border-orange-500/25 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-semibold">
              Current Streak
            </div>
            <div className="text-xl font-black text-white">
              {currentStreak} {currentStreak === 1 ? "day" : "days"}
            </div>
          </div>
        </div>

        <div className="bg-zinc-900/70 border border-amber-500/20 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-semibold">
              Best Streak
            </div>
            <div className="text-xl font-black text-white">
              {bestStreak} {bestStreak === 1 ? "day" : "days"}
            </div>
          </div>
        </div>

        <div className="bg-zinc-900/70 border border-emerald-500/20 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-semibold">
              Days Active
            </div>
            <div className="text-xl font-black text-white">
              {totalCheckedDays} {totalCheckedDays === 1 ? "day" : "days"}
            </div>
          </div>
        </div>

        <div className="bg-zinc-900/70 border border-indigo-500/20 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
            <Check className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 uppercase tracking-wider font-semibold">
              Checked Today
            </div>
            <div className="text-xl font-black text-white">
              {todayCompleted}
              <span className="text-sm font-medium text-zinc-500">/{todayTotal}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Check-Off Calendar */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">Check-Off Calendar</h3>
            <p className="text-xs text-zinc-400">
              Shows how many routine items you checked off each day.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setViewYear(now.getFullYear());
                setViewMonth(now.getMonth());
                setSelectedDateKey(todayKey);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-medium text-zinc-300 hover:text-white transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm font-semibold text-white min-w-[120px] text-center">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
          {WEEKDAY_HEADERS.map((h) => (
            <div key={h} className="text-[11px] font-semibold text-zinc-500 py-1">
              {h}
            </div>
          ))}
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateKey || !cell.dayNum) {
              return <div key={`empty-${idx}`} className="h-14 sm:h-16 rounded-xl bg-zinc-950/20" />;
            }

            const rec = liveHistory[cell.dateKey];
            const completed = rec?.completed || 0;
            const total = rec?.total || 0;
            const isTodayCell = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDateKey;
            const isAllDone = completed > 0 && total > 0 && completed >= total;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(cell.dateKey!)}
                className={`h-14 sm:h-16 rounded-xl p-1.5 sm:p-2 border flex flex-col justify-between items-start transition-all text-left ${isAllDone
                    ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-100"
                    : completed > 0
                      ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
                      : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                  } ${isTodayCell ? "ring-2 ring-indigo-500" : ""} ${isSelected && !isTodayCell ? "ring-1 ring-white/50" : ""
                  }`}
              >
                <span
                  className={`text-[11px] font-bold leading-none ${isTodayCell ? "text-indigo-300" : "text-zinc-300"
                    }`}
                >
                  {cell.dayNum}
                </span>

                {completed > 0 ? (
                  <span className="self-end text-[10px] sm:text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/25 text-emerald-300">
                    {total > 0 ? `${completed}/${total}` : `${completed}✓`}
                  </span>
                ) : (
                  <span className="self-end text-[10px] text-zinc-600 font-mono">0</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Date Summary Strip */}
        <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
          <span>
            Selected:{" "}
            <strong className="text-white font-mono">{selectedDateKey}</strong>
          </span>
          <span>
            {selectedRecord && selectedRecord.completed > 0 ? (
              <span className="text-emerald-400 font-medium">
                {selectedRecord.completed}
                {selectedRecord.total > 0 ? ` of ${selectedRecord.total}` : ""} routine tasks checked off
              </span>
            ) : (
              <span>No routine tasks checked off on this date</span>
            )}
          </span>
        </div>
      </div>
    </section>
  );
}

