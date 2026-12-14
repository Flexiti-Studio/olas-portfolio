/** Stored inside `lesson.content.mustKnow`. */
export interface MustKnowQuestion {
  id: string;
  question: string;
  answer: string;
  known: boolean;
}
export interface MustKnow {
  questions: MustKnowQuestion[];
  /** false when the topic had no lesson text and the AI used general knowledge */
  fromLesson: boolean;
  generatedAt: string;
}
