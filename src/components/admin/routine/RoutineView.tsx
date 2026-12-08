"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarClock,
  ArrowRight,
  ChevronRight,
  Sunrise,
  Sun,
  Moon,
  Loader2,
  RotateCcw,
  Images,
} from "lucide-react";
import {
  createEmptyWeeklyRoutine,
  DEFAULT_VISION_BOARD_IMAGES,
  formatTime12h,
  getLocalDateKey,
  ROUTINE_DAYS,
  RoutineCustomOrderMap,
  RoutineDay,
  RoutineHistoryMap,
  RoutineItem,
  RoutinePeriod,
  VisionBoardImage,
  WeeklyRoutineMap,
} from "@/lib/routine/routineData";
import Level3DIllustration from "@/components/admin/paths/Level3DIllustration";
import DayRoutineModal from "./DayRoutineModal";
import RoutineCalendarAndStreak from "./RoutineCalendarAndStreak";
import VisionBoardModal from "./VisionBoardModal";

function getOrderedItems(
  dayId: string,
  period: RoutinePeriod,
  list: RoutineItem[],
  customOrder: RoutineCustomOrderMap
): RoutineItem[] {
  if (customOrder[`${dayId}:${period}`]) {
    return list;
  }
  return [...list].sort((a, b) => a.time.localeCompare(b.time));
}

export default function RoutineView() {
  const [routine, setRoutine] = useState<WeeklyRoutineMap>(() => createEmptyWeeklyRoutine());
  const [history, setHistory] = useState<RoutineHistoryMap>({});
  const [visionBoard, setVisionBoard] = useState<VisionBoardImage[]>(DEFAULT_VISION_BOARD_IMAGES);
  const [customOrder, setCustomOrder] = useState<RoutineCustomOrderMap>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedDay, setSelectedDay] = useState<RoutineDay | null>(null);
  const [isVisionBoardOpen, setIsVisionBoardOpen] = useState(false);

  const todayJsIndex = new Date().getDay();
  const todayDay = ROUTINE_DAYS.find((d) => d.jsDayIndex === todayJsIndex) || ROUTINE_DAYS[0];
  const todayKey = getLocalDateKey();

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const res = await fetch("/api/admin/routine");
        if (res.ok) {
          const data = (await res.json()) as {
            routine?: WeeklyRoutineMap;
            history?: RoutineHistoryMap;
            visionBoard?: VisionBoardImage[];
            customOrder?: RoutineCustomOrderMap;
          };
          if (data.routine) setRoutine(data.routine);
          if (data.history) setHistory(data.history);
          if (data.visionBoard) setVisionBoard(data.visionBoard);
          if (data.customOrder) setCustomOrder(data.customOrder);
        }
      } catch (err) {
        console.error("Failed to fetch routine:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const persistRoutine = async (
    next: WeeklyRoutineMap,
    nextCustomOrder: RoutineCustomOrderMap = customOrder
  ) => {
    const todaySched = next[todayDay.id] || { morning: [], afternoon: [], evening: [] };
    const allToday = [...todaySched.morning, ...todaySched.afternoon, ...todaySched.evening];
    const nextHistory: RoutineHistoryMap = {
      ...history,
      [todayKey]: {
        completed: allToday.filter((i) => i.completed).length,
        total: allToday.length,
      },
    };

    setRoutine(next);
    setHistory(nextHistory);
    setCustomOrder(nextCustomOrder);
    setSaving(true);
    try {
      await fetch("/api/admin/routine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routine: next,
          history: nextHistory,
          visionBoard,
          customOrder: nextCustomOrder,
        }),
      });
    } catch (err) {
      console.error("Failed to save routine:", err);
    } finally {
      setSaving(false);
    }
  };

  const persistVisionBoard = async (nextImages: VisionBoardImage[]) => {
    setVisionBoard(nextImages);
    setSaving(true);
    try {
      await fetch("/api/admin/routine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visionBoard: nextImages }),
      });
    } catch (err) {
      console.error("Failed to save vision board:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleAddVisionImage = (img: Omit<VisionBoardImage, "id" | "createdAt">) => {
    const newImg: VisionBoardImage = {
      ...img,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    persistVisionBoard([...visionBoard, newImg]);
  };

  const handleDeleteVisionImage = (id: string) => {
    persistVisionBoard(visionBoard.filter((img) => img.id !== id));
  };

  const handleAddItem = (
    dayId: string,
    period: RoutinePeriod,
    item: Omit<RoutineItem, "id" | "completed">
  ) => {
    const newItem: RoutineItem = {
      ...item,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      completed: false,
    };
    const daySchedule = routine[dayId] || { morning: [], afternoon: [], evening: [] };
    const next: WeeklyRoutineMap = {
      ...routine,
      [dayId]: {
        ...daySchedule,
        [period]: [...daySchedule[period], newItem],
      },
    };
    persistRoutine(next);
  };

  const handleToggleItem = (dayId: string, period: RoutinePeriod, itemId: string) => {
    const daySchedule = routine[dayId] || { morning: [], afternoon: [], evening: [] };
    const next: WeeklyRoutineMap = {
      ...routine,
      [dayId]: {
        ...daySchedule,
        [period]: daySchedule[period].map((item) =>
          item.id === itemId ? { ...item, completed: !item.completed } : item
        ),
      },
    };
    persistRoutine(next);
  };

  const handleDeleteItem = (dayId: string, period: RoutinePeriod, itemId: string) => {
    const daySchedule = routine[dayId] || { morning: [], afternoon: [], evening: [] };
    const next: WeeklyRoutineMap = {
      ...routine,
      [dayId]: {
        ...daySchedule,
        [period]: daySchedule[period].filter((item) => item.id !== itemId),
      },
    };
    persistRoutine(next);
  };

  const handleEditItem = (
    dayId: string,
    period: RoutinePeriod,
    itemId: string,
    updates: { title: string; time: string; endTime?: string }
  ) => {
    const daySchedule = routine[dayId] || { morning: [], afternoon: [], evening: [] };
    const next: WeeklyRoutineMap = {
      ...routine,
      [dayId]: {
        ...daySchedule,
        [period]: daySchedule[period].map((item) =>
          item.id === itemId
            ? {
              ...item,
              title: updates.title,
              time: updates.time,
              endTime: updates.endTime,
            }
            : item
        ),
      },
    };
    persistRoutine(next);
  };

  const handleReorderItem = (
    dayId: string,
    period: RoutinePeriod,
    itemId: string,
    direction: "up" | "down"
  ) => {
    const daySchedule = routine[dayId] || { morning: [], afternoon: [], evening: [] };
    const list = [...getOrderedItems(dayId, period, daySchedule[period], customOrder)];
    const idx = list.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);

    const next: WeeklyRoutineMap = {
      ...routine,
      [dayId]: {
        ...daySchedule,
        [period]: list,
      },
    };
    const nextCustomOrder: RoutineCustomOrderMap = {
      ...customOrder,
      [`${dayId}:${period}`]: true,
    };
    persistRoutine(next, nextCustomOrder);
  };

  const handleSortByTime = (dayId: string, period: RoutinePeriod) => {
    const daySchedule = routine[dayId] || { morning: [], afternoon: [], evening: [] };
    const sorted = [...daySchedule[period]].sort((a, b) => a.time.localeCompare(b.time));
    const next: WeeklyRoutineMap = {
      ...routine,
      [dayId]: {
        ...daySchedule,
        [period]: sorted,
      },
    };
    const nextCustomOrder: RoutineCustomOrderMap = {
      ...customOrder,
      [`${dayId}:${period}`]: false,
    };
    persistRoutine(next, nextCustomOrder);
  };

  const handleCopyFromDay = (targetDayId: string, sourceDayId: string) => {
    const source = routine[sourceDayId];
    if (!source) return;
    const cloneList = (list: RoutineItem[]) =>
      list.map((item) => ({
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        completed: false,
      }));
    const next: WeeklyRoutineMap = {
      ...routine,
      [targetDayId]: {
        morning: cloneList(source.morning),
        afternoon: cloneList(source.afternoon),
        evening: cloneList(source.evening),
      },
    };
    persistRoutine(next);
  };

  const handleSyncToDays = (sourceDayId: string, targetDayIds: string[]) => {
    const source = routine[sourceDayId];
    if (!source || targetDayIds.length === 0) return;
    const cloneList = (list: RoutineItem[]) =>
      list.map((item) => ({
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        completed: false,
      }));
    const next: WeeklyRoutineMap = { ...routine };
    for (const targetId of targetDayIds) {
      if (targetId === sourceDayId) continue;
      next[targetId] = {
        morning: cloneList(source.morning),
        afternoon: cloneList(source.afternoon),
        evening: cloneList(source.evening),
      };
    }
    persistRoutine(next);
  };

  const handleResetWeeklyChecks = () => {
    const next: WeeklyRoutineMap = {};
    for (const day of ROUTINE_DAYS) {
      const sched = routine[day.id] || { morning: [], afternoon: [], evening: [] };
      next[day.id] = {
        morning: sched.morning.map((i) => ({ ...i, completed: false })),
        afternoon: sched.afternoon.map((i) => ({ ...i, completed: false })),
        evening: sched.evening.map((i) => ({ ...i, completed: false })),
      };
    }
    persistRoutine(next);
  };

  const todaySchedule = routine[todayDay.id] || { morning: [], afternoon: [], evening: [] };

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-800 pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium">
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Weekly Cadence</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Routine — Monday to Sunday
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Click any day along the horizontal chain to set up your Morning, Afternoon, and Evening routine with exact time blocks.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading routine...</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsVisionBoardOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-lg shadow-indigo-600/20"
              >
                <Images className="w-3.5 h-3.5" />
                <span>
                  Vision Board{visionBoard.length > 0 ? ` (${visionBoard.length})` : ""}
                </span>
              </button>

              <button
                type="button"
                onClick={handleResetWeeklyChecks}
                className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 flex items-center gap-1.5 transition-colors"
                title="Uncheck all completed tasks for a new week"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Week Checks</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Linked Weekly Chain (Horizontal on BOTH Desktop and Mobile) */}
      <section className="bg-zinc-900/50 border border-zinc-800/90 rounded-3xl p-4 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Monday – Sunday Chain (Click any day)
          </span>
          <span className="text-[11px] text-zinc-500 flex items-center gap-1">
            <span>Swipe horizontally</span>
            <ArrowRight className="w-3 h-3" />
          </span>
        </div>

        <div className="w-full overflow-x-auto pb-4 touch-pan-x">
          <div className="flex flex-row flex-nowrap items-center min-w-[1180px] px-2 py-4">
            {ROUTINE_DAYS.map((day, idx) => {
              const isToday = day.id === todayDay.id;
              const sched = routine[day.id] || { morning: [], afternoon: [], evening: [] };
              const totalTasks =
                sched.morning.length + sched.afternoon.length + sched.evening.length;
              const doneTasks = [...sched.morning, ...sched.afternoon, ...sched.evening].filter(
                (i) => i.completed
              ).length;
              const nextDay = ROUTINE_DAYS[idx + 1];
              const modelVariant = ((day.dayNumber - 1) % 4) + 1;

              return (
                <React.Fragment key={day.id}>
                  {/* Day Node */}
                  <button
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className="group flex flex-col items-center text-center focus:outline-none shrink-0 w-[148px] sm:w-[162px] transition-transform duration-200 hover:-translate-y-1"
                  >
                    {/* Top Day Label */}
                    <div
                      className="text-[11px] font-extrabold tracking-wider uppercase mb-3"
                      style={{ color: day.color }}
                    >
                      DAY 0{day.dayNumber} - {day.code}
                    </div>

                    {/* Concentric Ring + 3D Canvas */}
                    <div
                      className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full p-1.5 transition-all duration-300"
                      style={{
                        border: `5px solid ${day.color}`,
                        boxShadow: isToday
                          ? `0 0 28px ${day.glowColor}, inset 0 0 18px ${day.glowColor}`
                          : "0 10px 25px rgba(0,0,0,0.45)",
                      }}
                    >
                      {isToday && (
                        <div
                          className="absolute -top-2.5 -right-1 z-20 px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-md"
                          style={{ backgroundColor: day.color }}
                        >
                          TODAY
                        </div>
                      )}

                      <div
                        className="w-full h-full rounded-full bg-zinc-950/95 border-2 flex flex-col items-center justify-center relative overflow-hidden"
                        style={{ borderColor: `${day.color}88` }}
                      >
                        <div className="w-16 h-16 sm:w-20 sm:h-20 -mt-2">
                          <Level3DIllustration
                            levelNumber={modelVariant}
                            color={day.color}
                            size="sm"
                            isActive={isToday}
                          />
                        </div>
                        <span
                          className="text-base sm:text-lg font-black leading-none -mt-1 tracking-tight"
                          style={{ color: day.color }}
                        >
                          {day.code}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Day Title & Period Summary */}
                    <div className="mt-3 space-y-1">
                      <div className="text-xs sm:text-sm font-semibold text-zinc-200 group-hover:text-white transition-colors">
                        {day.label}
                      </div>
                      <div className="text-[10px] text-zinc-400 font-mono">
                        {totalTasks === 0 ? "No blocks set" : `${doneTasks}/${totalTasks} done`}
                      </div>
                      <div className="flex items-center justify-center gap-1.5 text-[10px] text-zinc-500 pt-0.5">
                        <span title="Morning">{sched.morning.length}M</span>
                        <span>•</span>
                        <span title="Afternoon">{sched.afternoon.length}A</span>
                        <span>•</span>
                        <span title="Evening">{sched.evening.length}E</span>
                      </div>
                    </div>
                  </button>

                  {/* Horizontal Connector Link */}
                  {nextDay && (
                    <div
                      className="flex items-center justify-center shrink-0 w-10 sm:w-14 -mt-12 px-0.5"
                      aria-hidden="true"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: day.color }}
                      />
                      <div
                        className="flex-1 border-t-2 border-dashed mx-1"
                        style={{
                          borderImage: `linear-gradient(to right, ${day.color}, ${nextDay.color}) 1`,
                        }}
                      />
                      <ChevronRight
                        className="w-3.5 h-3.5 -ml-2 shrink-0"
                        style={{ color: day.color }}
                      />
                      <ChevronRight
                        className="w-3.5 h-3.5 -ml-2 shrink-0"
                        style={{ color: nextDay.color }}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </section>

      {/* Today's Routine Breakdown */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">
              Today&apos;s Routine ({todayDay.label})
            </h2>
            <p className="text-xs text-zinc-400">
              Quick check-off for today&apos;s scheduled Morning, Afternoon, and Evening blocks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedDay(todayDay)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: todayDay.color }}
          >
            Edit {todayDay.label}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              { key: "morning", label: "Morning", icon: Sunrise, accent: "text-amber-400" },
              { key: "afternoon", label: "Afternoon", icon: Sun, accent: "text-sky-400" },
              { key: "evening", label: "Evening", icon: Moon, accent: "text-indigo-400" },
            ] as const
          ).map((period) => {
            const Icon = period.icon;
            const items = getOrderedItems(
              todayDay.id,
              period.key,
              todaySchedule[period.key],
              customOrder
            );
            return (
              <div
                key={period.key}
                className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${period.accent}`} />
                    <h3 className="text-sm font-bold text-white">{period.label}</h3>
                  </div>
                  <span className="text-xs font-mono text-zinc-500">{items.length}</span>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-zinc-500 italic py-3">
                    No {period.label.toLowerCase()} blocks scheduled yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {items.map((item) => (
                      <label
                        key={item.id}
                        className={`w-full text-left p-2.5 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${item.completed
                          ? "bg-emerald-500/10 border-emerald-500/30"
                          : "bg-zinc-950/60 border-zinc-800/80 hover:border-zinc-700"
                          }`}
                      >
                        <input
                          type="checkbox"
                          checked={item.completed}
                          onChange={() => handleToggleItem(todayDay.id, period.key, item.id)}
                          className="mt-1 h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-emerald-500 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-mono text-zinc-400">
                            {formatTime12h(item.time)}
                            {item.endTime ? ` – ${formatTime12h(item.endTime)}` : ""}
                          </div>
                          <div
                            className={`text-xs font-medium truncate ${item.completed ? "line-through text-zinc-500" : "text-zinc-200"
                              }`}
                          >
                            {item.title}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Streak Counter & Check-Off Calendar */}
      <RoutineCalendarAndStreak
        history={history}
        todayCompleted={
          [...todaySchedule.morning, ...todaySchedule.afternoon, ...todaySchedule.evening].filter(
            (i) => i.completed
          ).length
        }
        todayTotal={
          todaySchedule.morning.length +
          todaySchedule.afternoon.length +
          todaySchedule.evening.length
        }
      />

      {/* Day Routine Setup Popup Modal */}
      {selectedDay && (
        <DayRoutineModal
          day={selectedDay}
          schedule={routine[selectedDay.id] || { morning: [], afternoon: [], evening: [] }}
          customOrder={customOrder}
          isToday={selectedDay.id === todayDay.id}
          saving={saving}
          onClose={() => setSelectedDay(null)}
          onAddItem={handleAddItem}
          onToggleItem={handleToggleItem}
          onDeleteItem={handleDeleteItem}
          onEditItem={handleEditItem}
          onReorderItem={handleReorderItem}
          onSortByTime={handleSortByTime}
          onCopyFromDay={handleCopyFromDay}
          onSyncToDays={handleSyncToDays}
        />
      )}

      {/* Vision Board Slider Popup Modal */}
      {isVisionBoardOpen && (
        <VisionBoardModal
          images={visionBoard}
          saving={saving}
          onClose={() => setIsVisionBoardOpen(false)}
          onAddImage={handleAddVisionImage}
          onDeleteImage={handleDeleteVisionImage}
        />
      )}
    </div>
  );
}

