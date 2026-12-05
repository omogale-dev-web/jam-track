import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy } from "lucide-react";
import { ScoreRing } from "@/components/ScoreRing";
import { COLORS } from "@/lib/people";
import { formatDuration, formatMarks } from "@/components/ui";
import { isUuid } from "@/lib/api";
import { settleAttempts } from "@/lib/attempts";
import { rank } from "@/lib/compare";
import { allStudents } from "@/lib/data";
import { db, unwrap } from "@/lib/db";
import { requireStudent } from "@/lib/session";
import { STUDENT_NAMES, type Attempt, type Exam } from "@/lib/types";

export default async function Compare({ params }: { params: Promise<{ examId: string }> }) {
  const student = await requireStudent();
  const { examId } = await params;
  if (!isUuid(examId)) notFound();
  await settleAttempts();
  // Totals only: no answers or keys are loaded on this page. Reads run together.
  const [examResult, attemptResult, students] = await Promise.all([
    db().from("exams").select("*").eq("id", examId).maybeSingle(),
    db().from("exam_attempts").select("student_id,score,accuracy,correct_count,incorrect_count,time_taken_seconds").eq("exam_id", examId).not("graded_at", "is", null),
    allStudents(),
  ]);
  const exam = unwrap<Exam | null>(examResult);
  if (!exam) notFound();
  const attempts = unwrap<Attempt[]>(attemptResult);
  // Nothing about anyone's score is shown until the viewer has submitted.
  if (!attempts.some((a) => a.student_id === student.id)) {
    return (
      <div className="card pop text-center">
        <h1 className="h1">Comparison locked</h1>
        <p className="mt-2 text-muted">Submit your own attempt to see how others did.</p>
        <Link href={`/exam/${examId}`} className="btn-primary mt-4">Open the test</Link>
      </div>
    );
  }
  const names = new Map(students.map((s) => [s.id, s.name]));
  const standings = rank(
    attempts.map((a) => ({
      name: names.get(a.student_id)!,
      score: Number(a.score),
      accuracy: Number(a.accuracy),
      correct: a.correct_count!,
      incorrect: a.incorrect_count!,
      seconds: a.time_taken_seconds!,
    })),
  );
  const waiting = STUDENT_NAMES.filter((n) => !standings.some((s) => s.name === n));
  const max = Number(exam.max_score);

  return (
    <>
      <div>
        <Link href="/compare" className="text-sm text-accent">← All comparisons</Link>
        <h1 className="h1 mt-1 break-words">{exam.title}</h1>
        <p className="text-sm text-muted">{exam.question_count} questions · {formatMarks(max)} marks</p>
      </div>
      <div data-testid="standings" className="stagger grid gap-3 sm:grid-cols-3">
        {standings.map((s) => (
          <article key={s.name} className={`card ${s.name === student.name ? "border-accent/70" : ""}`}>
            <div className="flex items-center gap-4 sm:flex-col sm:text-center">
              <ScoreRing fraction={s.score / max} label={formatMarks(s.score)} color={COLORS[s.name]} />
              <div className="min-w-0">
                <h2 className="flex items-center gap-1.5 text-lg font-bold sm:justify-center">
                  {s.position === 1 && standings.length > 1 && <Trophy aria-label="Top score" className="size-4 text-warn" />}
                  {s.name}{s.name === student.name && <span className="text-xs font-normal text-muted">(you)</span>}
                </h2>
                <p className="text-sm text-muted">Rank {s.position} · {s.relative}</p>
              </div>
            </div>
            <div className="mt-3 flex justify-between text-sm"><span className="text-muted">Accuracy</span><b className="tabular-nums">{formatMarks(s.accuracy)}%</b></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-raised">
              <div className="grow-x h-full rounded-full" style={{ width: `${s.accuracy}%`, background: COLORS[s.name] }} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs text-muted">
              <div className="rounded-lg bg-raised p-2"><dd className="text-base font-bold text-good">{s.correct}</dd><dt>Correct</dt></div>
              <div className="rounded-lg bg-raised p-2"><dd className="text-base font-bold text-bad">{s.incorrect}</dd><dt>Incorrect</dt></div>
              <div className="rounded-lg bg-raised p-2"><dd className="text-base font-bold whitespace-nowrap text-text">{formatDuration(s.seconds)}</dd><dt>Time</dt></div>
            </dl>
          </article>
        ))}
        {waiting.map((n) => (
          <article key={n} className="card grid min-h-28 place-items-center border-dashed text-center">
            <div>
              <h2 className="font-bold">{n}</h2>
              <p className="text-sm text-muted">Not submitted yet</p>
            </div>
          </article>
        ))}
      </div>
      {waiting.length > 0 && <p className="text-sm text-muted">Reload this page after they finish.</p>}
    </>
  );
}
