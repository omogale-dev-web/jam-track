import assert from "node:assert/strict";
import { test } from "node:test";
import { parseModelJson } from "../../src/lib/ai-json";
import { analyseTopics } from "../../src/lib/analytics";
import { generateAccessCode, hashCode, verifyCode } from "../../src/lib/code-hash";
import { rank } from "../../src/lib/compare";
import { parseConfig, planSlots, splitByType } from "../../src/lib/generator";
import { cleanAnswer, grade, type GradableQuestion } from "../../src/lib/grading";
import { mathProblem, parseMath, renderTex } from "../../src/lib/math";
import { agreesWithKey, isNearDuplicate, markingFor, validateQuestion } from "../../src/lib/questions";
import { SCOPE, TOPICS } from "../../src/lib/types";
import { createToken, readToken } from "../../src/lib/token";

test("access codes: unique, hashed, tolerant of case and dashes", () => {
  const code = generateAccessCode();
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.notEqual(code, generateAccessCode());
  const hash = hashCode(code);
  assert.ok(!hash.includes(code.replace(/-/g, "")));
  assert.ok(verifyCode(code.toLowerCase().replace(/-/g, " "), hash));
  assert.ok(!verifyCode(generateAccessCode(), hash));
});

test("session tokens reject tampering and expiry", () => {
  const now = Math.floor(Date.now() / 1000);
  const token = createToken({ sid: "a", ver: 1, exp: now + 60 }, "s".repeat(40));
  assert.equal(readToken(token, "s".repeat(40))?.sid, "a");
  assert.equal(readToken(token, "t".repeat(40)), null);
  assert.equal(readToken("x" + token, "s".repeat(40)), null);
  assert.equal(readToken(createToken({ sid: "a", ver: 1, exp: now - 1 }, "k"), "k"), null);
});

test("LaTeX with single or double backslashes survives JSON parsing", () => {
  const single = String.raw`{"a":"$\frac{1}{2} \times \theta \neq \nabla \beta \rho \underline{x} \{1\}$\nNext line \"q\""}`;
  assert.equal((parseModelJson(single) as { a: string }).a, '$\\frac{1}{2} \\times \\theta \\neq \\nabla \\beta \\rho \\underline{x} \\{1\\}$\nNext line "q"');
  const correct = JSON.stringify({ a: "$\\frac{1}{2}$\n$$\\begin{pmatrix}1&0\\\\0&1\\end{pmatrix}$$" });
  const rows = String.raw`{"a":"$\begin{pmatrix}1&0\\0&1\end{pmatrix}$ $\begin{vmatrix} a \\ -b \end{vmatrix}$"}`;
  const parsed = (parseModelJson(rows) as { a: string }).a;
  assert.equal(parsed, String.raw`$\begin{pmatrix}1&0\\0&1\end{pmatrix}$ $\begin{vmatrix} a \\ -b \end{vmatrix}$`);
  assert.equal(mathProblem(parsed), null);
  assert.deepEqual(parseModelJson("```json\n" + correct + "\n```"), JSON.parse(correct));
});

test("raw markup is never accepted", () => {
  assert.equal(mathProblem(String.raw`Let $A=\begin{pmatrix}1&2\\3&4\end{pmatrix}$. Find $$\int_0^1 x^2\,dx$$ = _____`), null);
  for (const bad of [String.raw`Find \frac{1}{2}`, "Find x^2", "Cost is $5", String.raw`$\frac{1}{$`, "**bold**", String.raw`$\notacommand$`]) {
    assert.ok(mathProblem(bad), bad);
  }
});

const mcq = { type: "MCQ", statement: "What is the value of $1+1$ here?", options: ["$1$", "$2$", "$3$", "$4$"], answer: ["B"], explanation: "Adding one and one gives two." };

test("generated questions are validated", () => {
  const slot = { type: "MCQ" as const, topic: "Matrices", marks: 2 };
  assert.equal(typeof validateQuestion(mcq, slot, "Medium"), "object");
  for (const broken of [
    { ...mcq, answer: ["A", "B"] }, { ...mcq, answer: ["E"] }, { ...mcq, options: ["1", "2"] },
    { ...mcq, options: ["$1$", "$1$", "$3$", "$4$"] }, { ...mcq, explanation: "" }, { ...mcq, type: "NAT" }, undefined,
  ]) assert.equal(typeof validateQuestion(broken, slot, "Medium"), "string");
  const nat = validateQuestion({ ...mcq, type: "NAT", answer: 0.333333 }, { type: "NAT", topic: "Matrices", marks: 1 }, "Easy");
  assert.ok(typeof nat === "object" && "min" in nat.correct && Math.abs(nat.correct.min - 0.32) < 1e-9);
  assert.equal(typeof validateQuestion({ ...mcq, type: "NAT", answer: "abc" }, { type: "NAT", topic: "Matrices", marks: 1 }, "Easy"), "string");
});

test("duplicates and answer checks", () => {
  assert.ok(isNearDuplicate(mcq.statement, ["What is the value of $1+1$ here?"]));
  assert.ok(!isNearDuplicate(mcq.statement, ["Find the rank of the matrix $A$ given below."]));
  const q = validateQuestion(mcq, { type: "MCQ", topic: "Matrices", marks: 2 }, "Medium");
  assert.ok(typeof q === "object" && agreesWithKey(q, ["B"]) && !agreesWithKey(q, ["C"]) && !agreesWithKey(q, null));
});

test("exam settings are validated and followed", () => {
  const base = { topic: "Matrices", difficulty: "Hard", types: ["NAT", "MCQ"], count: "5", minutes: "30", subtopic: "Eigen<script>values" };
  const config = parseConfig(base);
  assert.ok(typeof config === "object");
  assert.equal(config.subtopic, "Eigenscriptvalues");
  assert.deepEqual(planSlots(config).map((s) => s.type), ["MCQ", "MCQ", "MCQ", "NAT", "NAT"]);
  for (const bad of [{ count: 21 }, { count: 1 }, { minutes: 4 }, { types: [] }, { topic: "History" }, { difficulty: "x" }]) {
    assert.equal(typeof parseConfig({ ...base, ...bad }), "string");
  }
});

test("exam structure follows the real IIT JAM paper", () => {
  assert.deepEqual(splitByType(["MCQ", "MSQ", "NAT"], 60), { MCQ: 30, MSQ: 10, NAT: 20 });
  assert.deepEqual(splitByType(["MCQ", "MSQ", "NAT"], 6), { MCQ: 3, MSQ: 1, NAT: 2 });
  assert.deepEqual(splitByType(["MSQ"], 5), { MCQ: 0, MSQ: 5, NAT: 0 });
  const full = planSlots({ topic: "Full Syllabus (Mixed)", subtopic: null, difficulty: "Medium", types: ["MCQ", "MSQ", "NAT"], count: 20, minutes: 60 });
  assert.equal(full.length, 20);
  assert.deepEqual(full.map((s) => s.type).join(""), "MCQ".repeat(10) + "MSQ".repeat(3) + "NAT".repeat(7));
  assert.ok(full.filter((s) => s.type === "MSQ").every((s) => s.marks === 2));
  // 1-mark questions come first inside a section, as in the paper.
  const mcq = full.filter((s) => s.type === "MCQ").map((s) => s.marks);
  assert.deepEqual(mcq, [...mcq].sort((a, b) => a - b));
  assert.ok(mcq.includes(1) && mcq.includes(2));
  assert.deepEqual(markingFor("MCQ", 1), { marks: 1, negative_marks: 0.333333 });
  assert.deepEqual(markingFor("NAT", 2), { marks: 2, negative_marks: 0 });
});

test("syllabus sections and renamed topics", () => {
  const section = parseConfig({ topic: "Real Analysis", difficulty: "Easy", types: ["MCQ"], count: 4, minutes: 10 });
  assert.ok(typeof section === "object");
  assert.deepEqual([...new Set(planSlots(section).map((s) => s.topic))].sort(), ["Functions of One Real Variable", "Sequences and Series of Real Numbers"]);
  assert.equal(typeof parseConfig({ ...section, topic: "toString" }), "string");
  assert.deepEqual(analyseTopics([{ topic: "Group Theory", is_correct: true }, { topic: "Groups", is_correct: false }]).map((r) => [r.topic, r.questions]), [["Groups", 2]]);
});

test("every syllabus heading has a scope for the AI", () => {
  assert.deepEqual(Object.keys(SCOPE), [...TOPICS]);
});

test("marking scheme and grading", () => {
  const make = (id: string, type: "MCQ" | "MSQ" | "NAT", correct: GradableQuestion["correct"]) => ({ id, type, correct, ...markingFor(type, 2) });
  const questions = [
    make("1", "MCQ", { keys: ["A"] }), make("2", "MCQ", { keys: ["B"] }), make("3", "MSQ", { keys: ["A", "C"] }),
    make("4", "MSQ", { keys: ["A", "C"] }), make("5", "NAT", { value: 2.5, min: 2.49, max: 2.51 }), make("6", "NAT", { value: 0, min: 0, max: 0 }),
  ];
  const { summary } = grade(questions, new Map<string, string | ("A" | "B" | "C")[]>([
    ["1", ["A"]], ["2", ["C"]], ["3", ["C", "A"]], ["4", ["A"]], ["5", "2.50"],
  ]));
  // +2, -2/3, +2, 0 (no partial marking), +2, unanswered
  assert.deepEqual(summary, { score: 5.33, max_score: 12, correct_count: 3, incorrect_count: 2, unanswered_count: 1, accuracy: 60 });
  const threeWrong = [1, 2, 3].map((n) => make(String(n), "MCQ", { keys: ["A"] }));
  assert.equal(grade(threeWrong, new Map(threeWrong.map((q) => [q.id, ["B" as const]]))).summary.score, -2);
});

test("answer input is validated", () => {
  assert.equal(cleanAnswer("MCQ", ["A", "B"]), undefined);
  assert.deepEqual(cleanAnswer("MSQ", ["C", "A", "A"]), ["A", "C"]);
  assert.equal(cleanAnswer("MSQ", []), null);
  assert.equal(cleanAnswer("NAT", "-.5"), "-.5");
  assert.equal(cleanAnswer("NAT", "1e5"), undefined);
});

test("topic analysis and ranking", () => {
  const rows = analyseTopics([
    ...[true, true, true].map((c) => ({ topic: "A", is_correct: c })),
    ...[false, null, null].map((c) => ({ topic: "B", is_correct: c })),
    { topic: "C", is_correct: true },
  ]);
  assert.deepEqual(Object.fromEntries(rows.map((r) => [r.topic, r.level])), { A: "Strong", B: "Weak", C: "Not enough data" });
  const base = { accuracy: 0, correct: 0, incorrect: 0, seconds: 1 };
  assert.deepEqual(rank([{ ...base, name: "Om", score: 2 }, { ...base, name: "Palak", score: 5 }]).map((r) => [r.name, r.position, r.relative]),
    [["Palak", 1, "Highest score"], ["Om", 2, "3 marks behind the top"]]);
});

test("doubled backslashes from the AI are repaired, real row breaks are not", () => {
  const broken = "$\\\\exists v \\\\in V;\\\\; \\\\text{such that } \\\\{u_1, v\\\\}$";
  const segs = parseMath(broken);
  const math = segs.filter((x) => x.type === "inline").map((x) => x.value).join(" ");
  assert.ok(!math.includes("\\\\") && math.includes("\\exists v \\in V") && math.includes("\\{u_1, v\\}"));
  assert.ok(segs.some((x) => x.type === "text" && x.value.includes("such that")), "words become wrappable text");
  assert.equal(mathProblem(broken), null);
  assert.ok(segs.every((x) => x.type !== "inline" || !renderTex(x.value, false).includes("operatorname")));
  const matrix = "$\\begin{pmatrix}a&b\\\\c&d\\\\\\end{pmatrix}$";
  assert.equal(parseMath("$x_{\\text{max}} + \\text{ if } y$").length, 3, "only top-level words are taken out");
  assert.equal(parseMath(matrix)[0].value, "\\begin{pmatrix}a&b\\\\c&d\\\\\\end{pmatrix}");
});
