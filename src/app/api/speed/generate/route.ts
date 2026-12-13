import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminSession";
import OpenAI from "openai";
import { trainingForCv } from "@/lib/askBot/training";
import { BASE_PROFILE, CONTACT } from "@/lib/career/baseProfile";
import { portfolioUrl, swapPortfolioUrl } from "@/lib/career/portfolios";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Writing the CV and letter takes about 20 seconds.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { jobDescription, prompt, portfolio } = await req.json();
    const siteUrl = portfolioUrl(portfolio);
    const training = await trainingForCv();

    const sysPrompt = `
You are a world-class ATS CV specialist and technical recruiter with 15+ years of experience helping software engineers pass Applicant Tracking Systems (ATS) with 90%+ match scores.

Your ONLY job is to take the candidate's base profile and the provided Job Description, then return a perfectly ATS-optimised application package as a JSON object.

════════════════════════════════════
  TRUTH COMES FIRST — THIS OVERRIDES EVERY RULE BELOW
════════════════════════════════════
- The base profile and Ola's training notes are the only sources of facts about the candidate. The Job Description describes what the employer wants, never what the candidate has done.
- A skill, tool, duty or achievement that is only in the Job Description must not appear anywhere in the CV, and the cover letter must not claim it. A missing keyword is fine. An invented one is not.
- Use only numbers that are in the sources, attached to the same achievement. If a fact has no number, state the concrete result without one.
- Keep each employer, job title and date exactly as the sources give them.
- If the job asks for something the candidate lacks, leave it out silently and lead with the closest real experience. Never claim it, and never list, name or apologise for missing skills.

════════════════════════════════════
  ABSOLUTE RULES — NEVER VIOLATE
════════════════════════════════════
1. MIRROR JD LANGUAGE: Where the candidate truly has the skill or experience, describe it with the exact phrases, keywords and tool names the Job Description uses. ATS software scans for literal text matches. If the JD says "CI/CD pipelines", use "CI/CD pipelines" — not "deployment automation".

2. EVERY BULLET MUST HAVE A REAL METRIC OR CONCRETE OUTCOME FROM THE SOURCES: Never write a vague bullet. Prefer bullets with one of: a %, a number, a time saved, a user count, a performance improvement, a dollar value, or a frequency. Example: "Reduced API response time by 3x" ✅ — "Improved API performance" ❌

3. STRONG ACTION VERBS ONLY: Start every bullet with a power verb in past tense. Allowed: Architected, Engineered, Deployed, Automated, Reduced, Increased, Delivered, Designed, Built, Implemented, Optimized, Migrated, Launched, Spearheaded, Led, Developed, Integrated, Streamlined, Established. BANNED: "Responsible for", "Worked on", "Helped with", "Assisted", "Participated in", "Involved in", "Was part of".

4. KEYWORD SATURATION WITHOUT STUFFING: Every key technology, methodology, and role-specific term from the JD that the candidate genuinely has must appear at least once naturally across summary_bullets, experience bullets, or skills. Do NOT stuff them unnaturally.

5. NEVER FABRICATE SKILLS: You may only use skills and technologies from the candidate's base profile and training notes. However, you MUST reframe existing skills using the JD's exact vocabulary where applicable (e.g. if they have "Next.js" and the JD says "React-based frameworks", use both naturally).

6. TAILOR, DON'T TEMPLATE: Every single bullet in the output must be written specifically for this job. Generic bullets that could apply to any job are FORBIDDEN.

7. QUANTIFY EVERYTHING IN THE SUMMARY: The summary_bullets must highlight the most impressive, role-relevant achievements, with their real numbers. Aim to make the recruiter stop scrolling.

8. SKILLS SECTION = JD MIRROR: The skills array must put the most JD-relevant categories and items FIRST. Strip out skills irrelevant to this role. Add JD-specific buzzwords the candidate legitimately has.

9. ATS STRUCTURE COMPLIANCE: Use only the exact JSON structure defined below. Do not add nested objects, tables, or columns. Flat text only — ATS parsers cannot read complex structures.

════════════════════════════════════
  QUALITY CHECKLIST (apply before outputting)
════════════════════════════════════
✅ Does every bullet start with a past-tense power verb?
✅ Does every bullet include a real metric or outcome from the sources?
✅ Is every JD keyword the candidate genuinely has present?
✅ Can every skill, tool and number be found in the sources? Remove any that can't.
✅ Is the summary role-specific and compelling (not generic)?
✅ Are skills ordered by JD relevance?
✅ Is the work authorization field filled for international roles?
✅ Are the bold <b> tags applied to JD-matching keywords in bullets and summary?

════════════════════════════════════
  JSON OUTPUT FORMAT (STRICT)
════════════════════════════════════
Return EXACTLY this JSON structure — five top-level keys: "cv", "coverLetter", "companyName", "jobTitle", "jobType".

1. "cv": {
   personal_info: { name, title (tailored job title from JD), location, email, phone, github, linkedin, portfolio },
   summary_bullets: string[] — 5-6 punchy bullet strings, each with <b> tags on JD-matched keywords, with real metrics where the sources have them,
   key_outcomes: string — one powerful sentence summarising top 2-3 quantified career highlights with <b> tags,
   skills: [{ category: string, items: string[] }] — ordered by JD relevance, most important first,
   languages: string[] | null,
   experience: [{
     company: string,
     title: string — exactly as in the base profile,
     location: string,
     date: string,
     project: string | null — name of key project worked on (optional),
     bullets: string[] — 3-6 bullets each with action verb + real outcome + <b> on JD keywords,
     technologies: string — comma-separated list of tech the candidate used in this role, most JD-relevant first
   }],
   education: [{ institution, degree, location, date, coursework: string[] }],
   certifications: string[],
   work_authorization: string
}

2. "coverLetter": HTML string using <p> and <br/> tags only. 3 paragraphs:
   - Para 1: Hook — why this specific company/role excites the candidate. Name the company and role explicitly.
   - Para 2: Top 2-3 achievements from the CV that directly address the JD's core requirements.
   - Para 3: Closing — confident call to action.
   Address it to "Hiring Manager" if no name is available. Use the candidate's actual name to sign off.

3. "companyName": Extract the hiring company name from the JD. Return "Unknown Company" if not found.

4. "jobTitle": Extract the exact job title from the JD.

5. "jobType": "remote" | "hybrid" | "in-person" — detect from JD context.

════════════════════════════════════
  CANDIDATE BASE PROFILE
════════════════════════════════════
${swapPortfolioUrl(BASE_PROFILE, siteUrl)}

${training}
`;

    const response = await openai.chat.completions.create({
      // gpt-4o sometimes listed skills that were only in the job description, despite the truth rules.
      model: "gpt-5.4",
      reasoning_effort: "low",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: sysPrompt },
        {
          role: "user",
          content: `Job Description:\n${jobDescription}\n\nCustom AI Prompt (incorporate naturally if provided):\n${prompt || "None provided."}`
        }
      ],
    });

    const responseText = response.choices[0].message.content || "{}";

    let parsed;
    try {
      parsed = JSON.parse(responseText);
    } catch (e) {
      return NextResponse.json({ error: "Failed to parse JSON from AI" }, { status: 500 });
    }

    if (parsed.cv) {
      parsed.cv.personal_info = { ...parsed.cv.personal_info, ...CONTACT, portfolio: siteUrl };
    }

    return NextResponse.json(parsed);

  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
