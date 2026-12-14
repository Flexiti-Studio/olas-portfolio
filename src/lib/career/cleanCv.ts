import { CONTACT } from "./baseProfile";

const MAX_SUMMARY_BULLETS = 3;
const MAX_PROJECTS = 2;

type Entry = Record<string, unknown>;

const entries = (value: unknown): Entry[] =>
  Array.isArray(value) ? value.filter((item): item is Entry => typeof item === "object" && item !== null) : [];

const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];

const normalizeTech = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/\.js\b/g, "")
    .replace(/\s+\d+(\.\d+)*\s*$/, "")
    .trim();

/** Keeps only the tools that the profile's section for this company, or a training note, really names. */
function namedTech(job: Entry, profile: string, training: string) {
  const { company, technologies } = job;
  if (typeof technologies !== "string" || typeof company !== "string" || !company) return technologies;
  const section = profile.split(/\n\s*\n/).find((block) => block.trim().split("\n")[0].includes(`| ${company} |`));
  if (!section) return technologies;
  const known = `${section}\n${training}`.toLowerCase();
  return technologies
    .split(",")
    .map((name) => name.trim())
    .filter((name) => {
      const tech = normalizeTech(name);
      return tech !== "" && known.includes(tech);
    })
    .join(", ");
}

/**
 * Tidies the AI's CV before it is shown: empty lines are dropped, lists are capped, contact
 * details come from our own data, and a project link or a job's tool stays only if the profile or training notes name it.
 */
export function cleanCv(cv: Entry, siteUrl: string, profile: string, training: string) {
  const sources = `${profile}\n${training}`;
  return {
    ...cv,
    personal_info: { ...(cv.personal_info as Entry | undefined), ...CONTACT, portfolio: siteUrl },
    summary_bullets: texts(cv.summary_bullets).slice(0, MAX_SUMMARY_BULLETS),
    skills: entries(cv.skills)
      .map((group) => ({ ...group, items: texts(group.items) }))
      .filter((group) => group.items.length > 0),
    experience: entries(cv.experience).map((job) => ({
      ...job,
      bullets: texts(job.bullets),
      technologies: namedTech(job, profile, training),
    })),
    projects: entries(cv.projects)
      .map((project) => ({
        ...project,
        bullets: texts(project.bullets),
        link: typeof project.link === "string" && project.link && sources.includes(project.link) ? project.link : null,
      }))
      .filter((project) => project.bullets.length > 0)
      .slice(0, MAX_PROJECTS),
    education: entries(cv.education).map((item) => ({ ...item, coursework: texts(item.coursework) })),
    certifications: texts(cv.certifications),
  };
}
