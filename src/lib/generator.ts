import { DEFAULT_MODEL, GenerationError, groqJson } from "./groq";
import { agreesWithKey, isNearDuplicate, validateQuestion, type DraftQuestion, type Slot } from "./questions";
import { LIMITS, QUESTION_TYPES, DIFFICULTIES, PAPER_SPLIT, topicsFor, SCOPE, type Difficulty, type QuestionType } from "./types";

export interface ExamConfig {
  topic: string;
  subtopic: string | null;
  difficulty: Difficulty;
  types: QuestionType[];
  count: number;
  minutes: number;
}

export function parseConfig(input: unknown): ExamConfig | string {
  const b = (input ?? {}) as Record<string, unknown>;
  const topic = String(b.topic ?? "");
  if (topicsFor(topic).length === 0) return "Choose a topic.";
  const difficulty = b.difficulty as Difficulty;
  if (!DIFFICULTIES.includes(difficulty)) return "Choose a difficulty.";
  const types = QUESTION_TYPES.filter((t) => Array.isArray(b.types) && b.types.includes(t));
  if (types.length === 0) return "Choose at least one question type.";
  const count = Number(b.count);
  if (!Number.isInteger(count) || count < LIMITS.minQuestions || count > LIMITS.maxQuestions)
    return `Number of questions must be ${LIMITS.minQuestions} to ${LIMITS.maxQuestions}.`;
  if (count < types.length) return "Ask for at least one question per selected type.";
  const minutes = Number(b.minutes);
  if (!Number.isInteger(minutes) || minutes < LIMITS.minMinutes || minutes > LIMITS.maxMinutes)
    return `Duration must be ${LIMITS.minMinutes} to ${LIMITS.maxMinutes} minutes.`;
  // Letters, digits and simple punctuation only: this text goes into the AI prompt.
  const subtopic = String(b.subtopic ?? "").replace(/[^\p{L}\p{N} ,.'()&-]/gu, "").trim().slice(0, LIMITS.maxSubtopic);
  return { topic, subtopic: subtopic || null, difficulty, types, count, minutes };
}

/** How many questions of each chosen type, in the same proportion as the real paper (30 MCQ : 10 MSQ : 20 NAT). */
export function splitByType(types: QuestionType[], count: number): Record<QuestionType, number> {
  const out = { MCQ: 0, MSQ: 0, NAT: 0 } as Record<QuestionType, number>;
  const total = types.reduce((sum, t) => sum + PAPER_SPLIT[t], 0);
  const share = types.map((t) => ({ t, exact: (count * PAPER_SPLIT[t]) / total }));
  for (const s of share) out[s.t] = Math.floor(s.exact);
  let left = count - types.reduce((sum, t) => sum + out[t], 0);
  for (const s of [...share].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
    if (left-- <= 0) break;
    out[s.t]++;
  }
  // Every chosen type appears at least once: take the question from the biggest group.
  for (const t of types) {
    if (out[t] > 0) continue;
    const biggest = types.reduce((a, b) => (out[b] > out[a] ? b : a));
    out[biggest]--;
    out[t] = 1;
  }
  return out;
}

/** Decides each question's type, marks and topic in code, in paper order:
 *  Section A (1-mark then 2-mark MCQ), Section B (2-mark MSQ), Section C (1-mark then 2-mark NAT). */
export function planSlots(c: ExamConfig, random = Math.random): Slot[] {
  const n = splitByType(c.types, c.count);
  const pool = [...topicsFor(c.topic)].sort(() => random() - 0.5);
  const plan: { type: QuestionType; marks: number }[] = [];
  for (const type of QUESTION_TYPES) {
    // Real paper: 10 of 30 MCQ and 10 of 20 NAT carry one mark, the rest two.
    const ones = type === "MCQ" ? Math.round(n[type] / 3) : type === "NAT" ? Math.round(n[type] / 2) : 0;
    for (let i = 0; i < n[type]; i++) plan.push({ type, marks: i < ones ? 1 : 2 });
  }
  return plan.map((p, i) => ({ ...p, topic: pool[i % pool.length] }));
}

const GENERATE_SYSTEM = `You set questions for the IIT JAM Mathematics (MA) examination. Reply with one JSON object only:
{"questions":[{"slot":1,"type":"MCQ","statement":"...","options":["...","...","...","..."],"answer":["B"],"explanation":"..."}]}
Rules:
- MCQ: four options, exactly one correct. MSQ: four options, one or more correct (usually two or three). "answer" lists the correct letters among A-D.
- NAT: no "options"; "answer" is a single number. Unless it is an integer, the statement must say "rounded off to two decimal places" and the answer must be rounded so.
- Every question must be original, unambiguous, self-contained (no figures) and verifiably correct. Solve it fully before stating the answer.
- Write ALL mathematics in LaTeX between $...$ (inline) or $$...$$ (display), including single variables, sets and numbers with powers. Never put LaTeX, ^, _ or braces outside $ delimiters. No Markdown.
- Escape every backslash for JSON (write \\\\frac, not \\frac).
- Put ordinary words outside the $ delimiters. Inside $...$ use \\text{...} only for one or two short words. Keep every option short.
- Do not prefix options with letters. Keep each explanation short (at most 120 words).`;

const VERIFY_SYSTEM = `You independently solve mathematics examination questions to check them. Reply with one JSON object only:
{"answers":[{"id":1,"answer":["A"]}]}
For MCQ and MSQ, "answer" lists every correct letter among A-D. For NAT, "answer" is a number (two decimals if not an integer).
If a question is wrong, ambiguous or has no correct answer, give "answer": null. Solve carefully.`;

const LEVEL: Record<Difficulty, string> = {
  Easy: "Easy: direct use of standard results; even 2-mark questions stay straightforward.",
  Medium: "Medium: typical IIT JAM level, as in a real paper.",
  Hard: "Hard: demanding IIT JAM level with subtle conditions, counterexamples or multi-step reasoning, even for 1-mark questions.",
};

const BATCH = 4;
const TIME_BUDGET_MS = 280_000;

export async function generateQuestions(config: ExamConfig, previous: string[]): Promise<DraftQuestion[]> {
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  const verifyModel = process.env.GROQ_VERIFY_MODEL || model;
  const verify = process.env.AI_VERIFY !== "false";
  const until = Date.now() + TIME_BUDGET_MS;
  const slots = planSlots(config);
  const done: (DraftQuestion | undefined)[] = new Array(slots.length);
  const seen = [...previous];
  const maxRounds = Math.ceil(config.count / BATCH) + 3;

  for (let round = 0; round < maxRounds; round++) {
    const open = slots.map((_, i) => i).filter((i) => !done[i]).slice(0, BATCH);
    if (open.length === 0) break;

    const user = [
      `Difficulty. ${LEVEL[config.difficulty]}`,
      config.subtopic ? `Focus on the subtopic: ${config.subtopic}.` : "",
      `Write exactly ${open.length} question(s):`,
      ...open.map((slot, n) => `slot ${n + 1}: type ${slots[slot].type}, ${slots[slot].marks} mark${slots[slot].marks === 1 ? "" : "s"} (${slots[slot].marks === 1 ? "short, one or two steps" : "longer, needs several connected steps"}), topic ${slots[slot].topic}`),
      "Stay strictly inside this official syllabus:",
      ...[...new Set(open.map((slot) => slots[slot].topic))].map((t) => `${t}: ${SCOPE[t]}.`),
      seen.length ? `Do not repeat these earlier questions:\n${seen.slice(-6).map((s) => `- ${s.slice(0, 100)}`).join("\n")}` : "",
    ].filter(Boolean).join("\n");

    let items: Record<string, unknown>[];
    try {
      const reply = (await groqJson({ system: GENERATE_SYSTEM, user, model, until, effort: config.difficulty === "Easy" ? "low" : "medium" })) as {
        questions?: unknown;
      };
      items = Array.isArray(reply.questions) ? (reply.questions as Record<string, unknown>[]) : [];
    } catch (e) {
      if (e instanceof GenerationError) throw e;
      console.warn("Unreadable AI reply:", (e as Error).message);
      continue;
    }

    const candidates: { slot: number; question: DraftQuestion }[] = [];
    open.forEach((slot, n) => {
      const raw = items.find((q) => Number(q?.slot) === n + 1);
      const result = validateQuestion(raw, slots[slot], config.difficulty);
      if (typeof result === "string") return console.warn(`Rejected question: ${result}`);
      if (isNearDuplicate(result.statement, seen)) return console.warn("Rejected question: near duplicate");
      seen.push(result.statement);
      candidates.push({ slot, question: result });
    });
    if (candidates.length === 0) continue;

    if (!verify) {
      for (const c of candidates) done[c.slot] = c.question;
      continue;
    }

    // Second opinion: the checker never sees the proposed answer.
    const sheet = candidates
      .map(({ question: q }, n) =>
        [`id ${n + 1} (${q.type}): ${q.statement}`, ...(q.options ?? []).map((o, k) => `${"ABCD"[k]}) ${o}`)].join("\n"),
      )
      .join("\n\n");
    try {
      const reply = (await groqJson({ system: VERIFY_SYSTEM, user: sheet, model: verifyModel, until, effort: "medium", maxTokens: 5000 })) as {
        answers?: { id?: unknown; answer?: unknown }[];
      };
      candidates.forEach((c, n) => {
        const solved = reply.answers?.find((a) => Number(a?.id) === n + 1)?.answer;
        if (solved != null && agreesWithKey(c.question, solved)) done[c.slot] = c.question;
        else console.warn("Rejected question: answer check disagreed");
      });
    } catch (e) {
      if (e instanceof GenerationError) throw e;
      console.warn("Unreadable checker reply:", (e as Error).message);
    }
  }

  const questions = done.filter((q): q is DraftQuestion => Boolean(q));
  if (questions.length !== config.count) {
    throw new GenerationError(
      `Only ${questions.length} of ${config.count} questions passed validation, so nothing was saved. Please try again.`,
    );
  }
  return questions;
}
