import { mathProblem } from "./math";
import { OPTION_KEYS, type CorrectAnswer, type Difficulty, type OptionKey, type QuestionType } from "./types";

export interface Slot {
  type: QuestionType;
  topic: string;
  /** 1 or 2, as in the official paper. MSQ is always 2. */
  marks: number;
}

export interface DraftQuestion {
  type: QuestionType;
  topic: string;
  difficulty: Difficulty;
  statement: string;
  options: string[] | null;
  correct: CorrectAnswer;
  explanation: string;
  marks: number;
  negative_marks: number;
}

/** IIT JAM marking: only MCQs carry negative marks (1/3 of a 1-mark and 2/3 of a 2-mark question). */
export function markingFor(type: QuestionType, marks: number) {
  const m = type === "MSQ" ? 2 : marks;
  const negative_marks = type === "MCQ" ? Math.round((m / 3) * 1e6) / 1e6 : 0;
  return { marks: m, negative_marks };
}

const text = (v: unknown, min: number, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length >= min && t.length <= max ? t : null;
};

export function natRange(value: number) {
  const tolerance = Number.isInteger(value) ? 0 : 0.01;
  return { value, min: value - tolerance, max: value + tolerance };
}

/** Turns one raw AI item into a question, or explains why it is rejected. */
export function validateQuestion(raw: unknown, slot: Slot, difficulty: Difficulty): DraftQuestion | string {
  if (!raw || typeof raw !== "object") return "not an object";
  const q = raw as Record<string, unknown>;
  if (q.type !== slot.type) return "wrong question type";
  const statement = text(q.statement, 15, 2000);
  const explanation = text(q.explanation, 15, 3000);
  if (!statement) return "missing statement";
  if (!explanation) return "missing explanation";

  let options: string[] | null = null;
  let correct: CorrectAnswer;

  if (slot.type === "NAT") {
    const value = typeof q.answer === "string" && q.answer.trim() !== "" ? Number(q.answer) : q.answer;
    if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1e9) return "NAT answer is not a number";
    correct = natRange(Number.isInteger(value) ? value : Math.round(value * 100) / 100);
  } else {
    if (!Array.isArray(q.options) || q.options.length !== 4) return "needs exactly four options";
    const cleaned = q.options.map((o) => text(o, 1, 600));
    if (cleaned.some((o) => o === null)) return "empty option";
    options = (cleaned as string[]).map((o) => o.replace(/^\(?[A-D][).:]\s+/, ""));
    if (new Set(options.map((o) => o.replace(/\s+/g, ""))).size !== 4) return "duplicate options";
    const given = Array.isArray(q.answer) ? q.answer : [q.answer];
    const keys = [...new Set(given)].filter((k): k is OptionKey => OPTION_KEYS.includes(k as OptionKey)).sort();
    if (keys.length !== given.length || keys.length === 0) return "invalid answer key";
    if (slot.type === "MCQ" && keys.length !== 1) return "MCQ must have one correct option";
    correct = { keys };
  }

  for (const piece of [statement, explanation, ...(options ?? [])]) {
    const problem = mathProblem(piece);
    if (problem) return problem;
  }

  return { type: slot.type, topic: slot.topic, difficulty, statement, options, correct, explanation, ...markingFor(slot.type, slot.marks) };
}

function shingles(s: string): Set<string> {
  const words = s.toLowerCase().replace(/\\(left|right|displaystyle|,|;|!)/g, "").match(/[a-z0-9]+|[^\sa-z0-9$\\{}]/g) ?? [];
  const out = new Set<string>();
  for (let i = 0; i <= Math.max(0, words.length - 3); i++) out.add(words.slice(i, i + 3).join(" "));
  return out;
}

export function isNearDuplicate(statement: string, existing: string[], threshold = 0.8): boolean {
  const a = shingles(statement);
  return existing.some((other) => {
    const b = shingles(other);
    let shared = 0;
    for (const s of a) if (b.has(s)) shared++;
    return shared / (a.size + b.size - shared || 1) >= threshold;
  });
}

/** Does an independent solver's answer agree with the generated key? */
export function agreesWithKey(q: DraftQuestion, solved: unknown): boolean {
  if ("keys" in q.correct) {
    const list = Array.isArray(solved) ? solved : [solved];
    return [...new Set(list.map(String))].sort().join() === q.correct.keys.join();
  }
  const n = typeof solved === "number" ? solved : typeof solved === "string" && solved.trim() ? Number(solved) : NaN;
  return n >= q.correct.min - 0.0051 && n <= q.correct.max + 0.0051;
}
