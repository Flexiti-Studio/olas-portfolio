/** Study plan maths: how long the line-up takes at a given daily pace. Dates are local "YYYY-MM-DD" strings. */

export type PlanBasis = "topics" | "course";

export interface StudyPlan {
  minutesPerDay: number;
  /** 0 = Sunday … 6 = Saturday */
  days: number[];
  startDate: string;
  /** topics = add up the topic times; course = use the length each course states for itself. */
  basis: PlanBasis;
  /** Total hours typed in by hand, by course id. Wins over the basis. */
  courseHours: Record<string, number>;
  /** The deadline fixed when the plan was saved. */
  targetDate: string | null;
}

export const DEFAULT_DAYS = [0, 1, 2, 3, 4, 5, 6];
/** Used when a course only says "12 weeks". Matches the 6-8 hours a week that other courses state. */
export const ASSUMED_HOURS_PER_WEEK = 7;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDay(key: string): string {
  return fromDateKey(key).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function formatMinutes(min: number): string {
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export type Pace = Pick<StudyPlan, "minutesPerDay" | "days">;
/** Used until a study plan is saved: 2 hours every day. */
export const DEFAULT_PACE: Pace = { minutesPerDay: 120, days: DEFAULT_DAYS };

/** "235h study time (118 days, 17 weeks)". Days are study days; weeks use the study days in a week. */
export function formatStudyTime(minutes: number, pace: Pace = DEFAULT_PACE): string {
  const days = Math.max(1, Math.ceil((minutes - 0.01) / pace.minutesPerDay));
  const weeks = Math.round((days / pace.days.length) * 2) / 2;
  const parts = [`${days} ${days === 1 ? "day" : "days"}`];
  if (weeks >= 1) parts.push(`${weeks} ${weeks === 1 ? "week" : "weeks"}`);
  return `${formatMinutes(minutes)} study time (${parts.join(", ")})`;
}

export function describePace(pace: Pace = DEFAULT_PACE): string {
  return `At ${formatMinutes(pace.minutesPerDay)} a day, ${pace.days.length === 7 ? "every day" : `${pace.days.length} days a week`}`;
}

/** Checks a plan from outside. Returns null when it can't be used. */
export function parsePlan(value: unknown): StudyPlan | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const minutesPerDay = Number(v.minutesPerDay);
  if (!Number.isFinite(minutesPerDay) || minutesPerDay < 15 || minutesPerDay > 960) return null;
  const days = Array.isArray(v.days)
    ? [...new Set(v.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    : [];
  if (!days.length) return null;
  if (typeof v.startDate !== "string" || !DATE.test(v.startDate)) return null;
  const courseHours: Record<string, number> = {};
  if (v.courseHours && typeof v.courseHours === "object") {
    for (const [id, hours] of Object.entries(v.courseHours)) {
      const n = Number(hours);
      if (Number.isFinite(n) && n > 0 && n <= 2000) courseHours[id] = n;
    }
  }
  return {
    minutesPerDay: Math.round(minutesPerDay),
    days,
    startDate: v.startDate,
    basis: v.basis === "course" ? "course" : "topics",
    courseHours,
    targetDate: typeof v.targetDate === "string" && DATE.test(v.targetDate) ? v.targetDate : null,
  };
}

/**
 * Reads "6 hours 30 mins", "60 hours", "24 weeks" or "20 weeks, 6 to 8 hours per week".
 * `assumed` is true when the weekly hours had to be guessed.
 */
export function parseDuration(text?: string | null): { minutes: number; assumed: boolean } | null {
  if (!text) return null;
  const t = text.toLowerCase();
  const weeks = t.match(/(\d+(?:\.\d+)?)\s*weeks?/);
  const range = t.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*h(?:ou)?rs?/);
  const single = t.match(/(\d+(?:\.\d+)?)\s*h(?:ou)?rs?/);
  const hours = range ? (Number(range[1]) + Number(range[2])) / 2 : single ? Number(single[1]) : null;
  if (weeks) {
    return { minutes: Number(weeks[1]) * (hours ?? ASSUMED_HOURS_PER_WEEK) * 60, assumed: hours === null };
  }
  const mins = Number(t.match(/(\d+)\s*min/)?.[1] ?? 0);
  const minutes = (hours ?? 0) * 60 + mins;
  return minutes > 0 ? { minutes, assumed: false } : null;
}

export interface PlanLesson {
  id: string;
  title: string;
  estimated_minutes: number;
}
export interface PlanCourse {
  id: string;
  title: string;
  estimated_duration?: string | null;
  /** false = the topic times are still the rough guesses from before they were calculated */
  times_set?: boolean;
  modules?: { lessons?: PlanLesson[] }[];
  progress?: { completed_lessons?: string[] } | null;
}

export type HoursSource = "manual" | "course" | "course-assumed" | "topics";

export interface CourseSchedule {
  id: string;
  title: string;
  totalMinutes: number;
  remainingMinutes: number;
  source: HoursSource;
  /** null when the course is already finished */
  finishDate: string | null;
}
export interface NextTopic {
  courseId: string;
  lessonId: string;
  courseTitle: string;
  title: string;
  minutes: number;
  /** true when the topic is longer than the time left in the session */
  partial: boolean;
}
export interface Schedule {
  byCourse: Record<string, CourseSchedule>;
  remainingMinutes: number;
  studyDays: number;
  finishDate: string | null;
  nextSession: NextTopic[];
}

const minutesOf = (lesson: PlanLesson) => lesson.estimated_minutes || 5;
const lessonsOf = (course: PlanCourse) => (course.modules ?? []).flatMap(m => m.lessons ?? []);

/** Total length of one course under the plan. */
export function courseLength(
  course: PlanCourse,
  plan: Pick<StudyPlan, "basis" | "courseHours">
): { minutes: number; source: HoursSource } {
  const manual = plan.courseHours[course.id];
  if (manual) return { minutes: manual * 60, source: "manual" };
  if (plan.basis === "course") {
    const stated = parseDuration(course.estimated_duration);
    if (stated) return { minutes: stated.minutes, source: stated.assumed ? "course-assumed" : "course" };
  }
  return { minutes: lessonsOf(course).reduce((sum, l) => sum + minutesOf(l), 0), source: "topics" };
}

/** Walks the courses in order, filling each study day. Days before `today` are never used. */
export function buildSchedule(courses: PlanCourse[], plan: StudyPlan, today = toDateKey(new Date())): Schedule {
  const studyDates: string[] = [];
  const cursor = fromDateKey(plan.startDate > today ? plan.startDate : today);
  const dayAt = (index: number) => {
    while (studyDates.length <= index) {
      if (plan.days.includes(cursor.getDay())) studyDates.push(toDateKey(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    return studyDates[index];
  };
  const daysFor = (minutes: number) => Math.ceil((minutes - 0.01) / plan.minutesPerDay);

  let used = 0;
  let finishDate: string | null = null;
  const nextSession: NextTopic[] = [];
  const byCourse: Record<string, CourseSchedule> = {};

  for (const course of courses) {
    const lessons = lessonsOf(course);
    const done = new Set(course.progress?.completed_lessons ?? []);
    const { minutes: totalMinutes, source } = courseLength(course, plan);
    const listed = lessons.reduce((sum, l) => sum + minutesOf(l), 0);
    // Longer topics take a bigger share of the course's hours.
    const scale = listed ? totalMinutes / listed : 0;
    let remainingMinutes = 0;

    for (const lesson of lessons) {
      if (done.has(lesson.id)) continue;
      const need = minutesOf(lesson) * scale;
      const room = plan.minutesPerDay - used;
      if (room >= 1) {
        nextSession.push({
          courseId: course.id,
          lessonId: lesson.id,
          courseTitle: course.title,
          title: lesson.title,
          minutes: Math.min(need, room),
          partial: need > room + 0.5,
        });
      }
      used += need;
      remainingMinutes += need;
    }

    const courseFinish = remainingMinutes > 0 ? dayAt(daysFor(used) - 1) : null;
    finishDate = courseFinish ?? finishDate;
    byCourse[course.id] = { id: course.id, title: course.title, totalMinutes, remainingMinutes, source, finishDate: courseFinish };
  }

  return { byCourse, remainingMinutes: used, studyDays: used > 0 ? daysFor(used) : 0, finishDate, nextSession };
}

/** Whole days from a to b. */
export function daysBetween(a: string, b: string): number {
  return Math.round((fromDateKey(b).getTime() - fromDateKey(a).getTime()) / 86_400_000);
}
