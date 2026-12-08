export type RoutinePeriod = "morning" | "afternoon" | "evening";

export interface RoutineItem {
  id: string;
  title: string;
  time: string; // HH:mm 24h format for <input type="time">
  endTime?: string;
  completed: boolean;
}

export interface DayRoutineSchedule {
  morning: RoutineItem[];
  afternoon: RoutineItem[];
  evening: RoutineItem[];
}

export type WeeklyRoutineMap = Record<string, DayRoutineSchedule>;

export interface DailyCompletionRecord {
  completed: number;
  total: number;
}

export type RoutineHistoryMap = Record<string, DailyCompletionRecord>; // key: YYYY-MM-DD

export type RoutineCustomOrderMap = Record<string, boolean>; // key: `${dayId}:${period}`

export interface VisionBoardImage {
  id: string;
  url: string;
  caption?: string;
  createdAt: string;
}

export const DEFAULT_VISION_BOARD_IMAGES: VisionBoardImage[] = [
  {
    id: "vision-local-1",
    url: "/visionboard/1.png",
    caption: "Vision Board 1",
    createdAt: "2026-12-08T00:00:00.000Z",
  },
  {
    id: "vision-local-2",
    url: "/visionboard/2.png",
    caption: "Vision Board 2",
    createdAt: "2026-12-08T00:00:00.000Z",
  },
];

export interface RoutineDay {
  id: "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
  dayNumber: number;
  code: string;
  label: string;
  subtitle: string;
  color: string;
  glowColor: string;
  jsDayIndex: number; // 0 = Sun, 1 = Mon ... 6 = Sat
}

export const ROUTINE_DAYS: RoutineDay[] = [
  {
    id: "monday",
    dayNumber: 1,
    code: "MON",
    label: "Monday",
    subtitle: "01 | Fresh Start",
    color: "#22678A",
    glowColor: "rgba(34, 103, 138, 0.35)",
    jsDayIndex: 1,
  },
  {
    id: "tuesday",
    dayNumber: 2,
    code: "TUE",
    label: "Tuesday",
    subtitle: "02 | Deep Focus",
    color: "#149A8A",
    glowColor: "rgba(20, 154, 138, 0.35)",
    jsDayIndex: 2,
  },
  {
    id: "wednesday",
    dayNumber: 3,
    code: "WED",
    label: "Wednesday",
    subtitle: "03 | Midweek Push",
    color: "#3B82F6",
    glowColor: "rgba(59, 130, 246, 0.35)",
    jsDayIndex: 3,
  },
  {
    id: "thursday",
    dayNumber: 4,
    code: "THU",
    label: "Thursday",
    subtitle: "04 | Momentum",
    color: "#8B5CF6",
    glowColor: "rgba(139, 92, 246, 0.35)",
    jsDayIndex: 4,
  },
  {
    id: "friday",
    dayNumber: 5,
    code: "FRI",
    label: "Friday",
    subtitle: "05 | Wrap & Review",
    color: "#E09619",
    glowColor: "rgba(224, 150, 25, 0.35)",
    jsDayIndex: 5,
  },
  {
    id: "saturday",
    dayNumber: 6,
    code: "SAT",
    label: "Saturday",
    subtitle: "06 | Recharge & Build",
    color: "#EC4899",
    glowColor: "rgba(236, 72, 153, 0.35)",
    jsDayIndex: 6,
  },
  {
    id: "sunday",
    dayNumber: 7,
    code: "SUN",
    label: "Sunday",
    subtitle: "07 | Reset & Plan",
    color: "#D93829",
    glowColor: "rgba(217, 56, 41, 0.35)",
    jsDayIndex: 0,
  },
];

export function createEmptyWeeklyRoutine(): WeeklyRoutineMap {
  const map: WeeklyRoutineMap = {};
  for (const day of ROUTINE_DAYS) {
    map[day.id] = { morning: [], afternoon: [], evening: [] };
  }
  return map;
}

export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(":")) return time24;
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${period}`;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function computeRoutineStreak(
  history: RoutineHistoryMap,
  referenceDate: Date = new Date()
): { currentStreak: number; bestStreak: number; totalCheckedDays: number } {
  const todayKey = getLocalDateKey(referenceDate);
  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);

  // Current streak: count backwards from today (or yesterday if today has 0 so far)
  let currentStreak = 0;
  const startOffset = (history[todayKey]?.completed || 0) > 0 ? 0 : (history[yesterdayKey]?.completed || 0) > 0 ? 1 : -1;

  if (startOffset >= 0) {
    const cursor = new Date(referenceDate);
    cursor.setDate(cursor.getDate() - startOffset);
    while (true) {
      const key = getLocalDateKey(cursor);
      if ((history[key]?.completed || 0) > 0) {
        currentStreak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
  }

  // Best streak across all recorded dates
  const activeDates = Object.entries(history)
    .filter(([, rec]) => rec.completed > 0)
    .map(([dateKey]) => dateKey)
    .sort();

  let bestStreak = 0;
  let running = 0;
  let prevDate: Date | null = null;

  for (const dateKey of activeDates) {
    const [y, m, d] = dateKey.split("-").map(Number);
    const curr = new Date(y, m - 1, d);
    if (prevDate) {
      const diffDays = Math.round((curr.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
      running = diffDays === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevDate = curr;
  }

  return {
    currentStreak,
    bestStreak,
    totalCheckedDays: activeDates.length,
  };
}

