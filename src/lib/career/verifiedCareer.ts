interface CareerItem {
  name?: string;
  title?: string;
  date?: string;
  status?: string;
}

export interface CareerRecord {
  title: string;
  status: string;
  skills: unknown;
  education: unknown;
  certifications: unknown;
  timeline: unknown;
}

function toItems(value: unknown): CareerItem[] {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  return Array.isArray(parsed)
    ? parsed.filter((item): item is CareerItem => typeof item === "object" && item !== null)
    : [];
}

const LEARNING = new Set(["learning", "progress", "in-progress"]);

/**
 * Careers mix real history with roadmaps. Only items explicitly marked "have" (or a
 * completed timeline step) count as facts; unknown statuses and the long guide-style
 * descriptions are left out so they can't be passed off as experience.
 */
export function buildCareerContext(careers: CareerRecord[]) {
  const have = { skills: new Set<string>(), education: new Set<string>(), certifications: new Set<string>() };
  const learning = new Set<string>();
  const completed = new Set<string>();
  const goals: string[] = [];

  for (const career of careers) {
    for (const key of ["skills", "education", "certifications"] as const) {
      for (const { name, status } of toItems(career[key])) {
        if (!name) continue;
        if (status === "have") have[key].add(name);
        else if (status && LEARNING.has(status)) learning.add(name);
      }
    }
    for (const { title, date, status } of toItems(career.timeline)) {
      if (title && status === "completed") completed.add(date ? `${title} (${date})` : title);
    }
    if (career.status === "Planned") goals.push(career.title.trim());
  }

  const allHave = new Set([...have.skills, ...have.education, ...have.certifications]);
  const line = (label: string, values: Iterable<string>) => {
    const list = [...values];
    return list.length > 0 ? `${label}: ${list.join("; ")}` : "";
  };

  const facts = [
    line("SKILLS OLA HAS", have.skills),
    line("EDUCATION AND TOOLS OLA HAS", have.education),
    line("CERTIFICATIONS OLA HAS", have.certifications),
    line("COMPLETED MILESTONES", completed),
  ].filter(Boolean);
  const plans = [
    line("CURRENTLY LEARNING (not yet a skill)", [...learning].filter((name) => !allHave.has(name))),
    line("FUTURE GOALS (no experience yet)", goals),
  ].filter(Boolean);

  return { facts: facts.join("\n"), plans: plans.join("\n") };
}
