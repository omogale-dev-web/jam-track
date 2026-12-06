import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MathText } from "@/components/MathText";
import { RetakeButton } from "@/components/RetakeButton";
import { formatDuration, formatMarks, Stat } from "@/components/ui";
import { settleAttempts } from "@/lib/attempts";
import { isUuid } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import { requireStudent } from "@/lib/session";
import { OPTION_KEYS, type Attempt, type Exam, type FullQuestion, type ResponseRow } from "@/lib/types";

export default async function Result({ params }: { params: Promise<{ attemptId: string }> }) {
  const student = await requireStudent();
  const { attemptId } = await params;
  if (!isUuid(attemptId)) notFound();
  await settleAttempts();
  // Filtering by student_id means nobody can open another student's result.
  const attempt = unwrap<Attempt | null>(
    await db().from("exam_attempts").select("*").eq("id", attemptId).eq("student_id", student.id).maybeSingle(),
  );
  if (!attempt) notFound();
  // Answer keys are loaded only after this check.
  if (!attempt.submitted_at) redirect(`/exam/${attempt.exam_id}`);

  // Independent reads run at the same time.
  const [examResult, questionResult, responseResult] = await Promise.all([
    db().from("exams").select("*").eq("id", attempt.exam_id).single(),
    db().from("exam_questions").select("*").eq("exam_id", attempt.exam_id).order("position"),
    db().from("exam_responses").select("*").eq("attempt_id", attempt.id),
  ]);
  const exam = unwrap<Exam>(examResult);
  const questions = unwrap<FullQuestion[]>(questionResult);
  const responses = unwrap<ResponseRow[]>(responseResult);
  const byQuestion = new Map(responses.map((r) => [r.question_id, r]));

  return (
    <>
      <h1 className="h1 break-words">{exam.title}</h1>
      <section className="stagger grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Total score" value={formatMarks(attempt.score ?? 0)} tone="text-accent" />
        <Stat label="Maximum marks" value={formatMarks(attempt.max_score ?? 0)} />
        <Stat label="Accuracy" value={`${formatMarks(attempt.accuracy ?? 0)}%`} />
        <Stat label="Time taken" value={formatDuration(attempt.time_taken_seconds ?? 0)} />
        <Stat label="Correct" value={attempt.correct_count} tone="text-good" />
        <Stat label="Incorrect" value={attempt.incorrect_count} tone="text-bad" />
        <Stat label="Unanswered" value={attempt.unanswered_count} />
      </section>
      <div className="flex flex-wrap gap-2">
        <Link href={`/compare/${exam.id}`} className="btn-primary">Compare with others</Link>
        <RetakeButton examId={exam.id} className="btn-ghost" />
      </div>

      <h2 className="pt-2 font-semibold">Solutions</h2>
      <p className="text-sm text-muted">Questions and answer keys are AI generated. If a solution looks wrong, check it before relying on it.</p>
      {questions.map((q) => {
        const r = byQuestion.get(q.id);
        const chosen = Array.isArray(r?.answer) ? r.answer : [];
        const keys = "keys" in q.correct ? q.correct.keys : [];
        const status = r?.is_correct === true ? ["Correct", "text-good"] : r?.is_correct === false ? ["Incorrect", "text-bad"] : ["Unanswered", "text-muted"];
        return (
          <article key={q.id} className="card space-y-3">
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="font-semibold">Question {q.position} · {q.type} · {q.topic}</span>
              <span className={`font-semibold ${status[1]}`}>{status[0]} ({Number(r?.marks_awarded ?? 0) > 0 ? "+" : ""}{formatMarks(r?.marks_awarded ?? 0)})</span>
            </div>
            <MathText>{q.statement}</MathText>
            {q.options && (
              <ul className="space-y-2">
                {q.options.map((option, i) => {
                  const key = OPTION_KEYS[i];
                  const right = keys.includes(key);
                  const picked = chosen.includes(key);
                  return (
                    <li key={key} className={`flex gap-3 rounded-lg border p-3 ${right ? "border-good/70 bg-good/10" : picked ? "border-bad/70 bg-bad/10" : "border-line"}`}>
                      <b>{key}.</b>
                      <MathText className="grow">{option}</MathText>
                      <span className="shrink-0 text-xs text-muted">{[picked && "your answer", right && "correct"].filter(Boolean).join(" · ")}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {"value" in q.correct && (
              <p className="text-sm">
                Your answer: <b>{typeof r?.answer === "string" ? r.answer : "none"}</b> · Correct answer: <b className="text-good">{q.correct.value}</b>
                {q.correct.min !== q.correct.max && <span className="text-muted"> (accepted {formatMarks(q.correct.min)} to {formatMarks(q.correct.max)})</span>}
              </p>
            )}
            <div className="rounded-lg bg-raised p-3">
              <div className="mb-1 text-xs font-semibold text-muted">Explanation</div>
              <MathText>{q.explanation}</MathText>
            </div>
          </article>
        );
      })}
    </>
  );
}
