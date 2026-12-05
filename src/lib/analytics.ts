import { RENAMED_TOPICS } from "./types";

export type Level = "Strong" | "Developing" | "Weak" | "Not enough data";

export interface TopicRow {
  topic: string;
  questions: number;
  attempted: number;
  correct: number;
  accuracy: number; // correct / questions seen, percent
  level: Level;
  suggestion: string;
}

export const MIN_QUESTIONS = 3;

export function analyseTopics(items: { topic: string; is_correct: boolean | null }[]): TopicRow[] {
  const totals = new Map<string, { questions: number; attempted: number; correct: number }>();
  for (const item of items) {
    const topic = RENAMED_TOPICS[item.topic] ?? item.topic;
    const t = totals.get(topic) ?? { questions: 0, attempted: 0, correct: 0 };
    t.questions++;
    if (item.is_correct !== null) t.attempted++;
    if (item.is_correct) t.correct++;
    totals.set(topic, t);
  }
  return [...totals]
    .map(([topic, t]) => {
      const accuracy = Math.round((t.correct / t.questions) * 100);
      const level: Level = t.questions < MIN_QUESTIONS ? "Not enough data" : accuracy >= 70 ? "Strong" : accuracy >= 40 ? "Developing" : "Weak";
      let suggestion: string;
      if (level === "Not enough data") suggestion = `Attempt more ${topic} questions to get a reliable picture.`;
      else if (level === "Strong") suggestion = "Keep it fresh with an occasional Hard-level test.";
      else if (t.attempted < t.questions / 2) suggestion = "Many questions were left blank. Revise the core results, then practise at Easy level.";
      else if (level === "Weak") suggestion = "Rework definitions and standard theorems, review the explanations, then retest at Easy or Medium.";
      else suggestion = "Review the solutions to the questions you missed and practise at Medium level.";
      return { topic, ...t, accuracy, level, suggestion };
    })
    .sort((a, b) => b.accuracy - a.accuracy || b.questions - a.questions);
}
