export interface RawQuestion {
  type?: string;
  question: string;
  options?: string[];
  correctAnswer?: unknown;
  explanation?: string;
}
export interface QuizQuestion extends RawQuestion {
  id: string;
  options: string[];
  correctAnswer: string;
}

export const SECONDS_PER_QUESTION = 180;

const tidy = (value: unknown) => String(value ?? "").trim().toLowerCase();

/** Saved answers can differ from the option in case or spacing, or be just a letter ("B"). */
function matchOption(options: string[], answer: unknown): string {
  const wanted = tidy(answer);
  const exact = options.find(o => tidy(o) === wanted);
  if (exact !== undefined) return exact;
  const letter = wanted.match(/^(?:option\s+)?([a-e])[).:]?$/)?.[1];
  return (letter && options[letter.charCodeAt(0) - 97]) || String(answer ?? "");
}

/**
 * All quiz questions of a course. Ids come from the position, because saved questions may have none
 * and the answers are looked up by id on every render.
 */
export function courseQuestions(modules: { id: string; quiz?: { questions?: RawQuestion[] } | null }[]): QuizQuestion[] {
  return modules.flatMap(m =>
    (m.quiz?.questions ?? []).map((q, i) => {
      const options = q.options?.length ? q.options : ["True", "False"];
      return { ...q, id: `${m.id}_${i}`, options, correctAnswer: matchOption(options, q.correctAnswer) };
    })
  );
}

export function gradeQuiz(questions: QuizQuestion[], answers: Record<string, string>) {
  const correct = questions.filter(q => answers[q.id] === q.correctAnswer).length;
  const score = questions.length ? Math.round((correct / questions.length) * 100) : 0;
  return { correct, score, passed: score >= 80 };
}
