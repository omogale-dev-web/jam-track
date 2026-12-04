import type { Answer, CorrectAnswer, QuestionType } from "./types";

export const NAT_PATTERN = /^-?(\d+(\.\d*)?|\.\d+)$/;

export interface GradableQuestion {
  id: string;
  type: QuestionType;
  correct: CorrectAnswer;
  marks: number;
  negative_marks: number;
}

export function isAnswered(answer: Answer | null | undefined): boolean {
  return Array.isArray(answer) ? answer.length > 0 : typeof answer === "string" && answer.trim() !== "";
}

export function isCorrect(q: GradableQuestion, answer: Answer): boolean {
  if ("keys" in q.correct) {
    // No partial marking: the chosen set must match exactly.
    return Array.isArray(answer) && [...answer].sort().join() === [...q.correct.keys].sort().join();
  }
  if (typeof answer !== "string" || !NAT_PATTERN.test(answer.trim())) return false;
  const n = Number(answer);
  return n >= q.correct.min - 1e-9 && n <= q.correct.max + 1e-9;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function grade(questions: GradableQuestion[], answers: Map<string, Answer | null>) {
  let score = 0;
  let correct = 0;
  let incorrect = 0;
  const responses = questions.map((q) => {
    const answer = answers.get(q.id);
    if (!isAnswered(answer)) return { question_id: q.id, is_correct: null, marks_awarded: 0 };
    const right = isCorrect(q, answer!);
    const awarded = right ? Number(q.marks) : -Number(q.negative_marks) || 0;
    score += awarded;
    if (right) correct++;
    else incorrect++;
    return { question_id: q.id, is_correct: right, marks_awarded: awarded };
  });
  const attempted = correct + incorrect;
  return {
    summary: {
      score: round2(score),
      max_score: round2(questions.reduce((sum, q) => sum + Number(q.marks), 0)),
      correct_count: correct,
      incorrect_count: incorrect,
      unanswered_count: questions.length - attempted,
      accuracy: attempted ? round2((correct / attempted) * 100) : 0,
    },
    responses,
  };
}

/** Accepts only well-formed answers for the question type. Returns undefined if invalid. */
export function cleanAnswer(type: QuestionType, input: unknown): Answer | null | undefined {
  if (input === null) return null;
  if (type === "NAT") {
    if (typeof input !== "string" || input.length > 20) return undefined;
    const t = input.trim();
    return t === "" ? null : NAT_PATTERN.test(t) ? t : undefined;
  }
  if (!Array.isArray(input) || !input.every((k) => ["A", "B", "C", "D"].includes(k))) return undefined;
  const keys = [...new Set(input)].sort() as Exclude<Answer, string>;
  if (type === "MCQ" && keys.length > 1) return undefined;
  return keys.length ? keys : null;
}
