import Link from "next/link";
import { notFound } from "next/navigation";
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
  const exam = unwrap<Exam | null>(await db().from("exams").select("*").eq("id", examId).maybeSingle());
  if (!exam) notFound();

  const own = unwrap<{ submitted_at: string | null } | null>(
    await db().from("exam_attempts").select("submitted_at").eq("exam_id", examId).eq("student_id", student.id).maybeSingle(),
  );
  if (!own?.submitted_at) {
    return (
      <div className="card text-center">
        <h1 className="h1">Comparison locked</h1>
        <p className="mt-2 text-muted">Submit your own attempt to see how others did.</p>
        <Link href={`/exam/${examId}`} className="btn-primary mt-4">Open the test</Link>
      </div>
    );
  }

  // Totals only: no answers or keys are loaded on this page.
  const attempts = unwrap<Attempt[]>(
    await db().from("exam_attempts").select("student_id,score,accuracy,correct_count,incorrect_count,time_taken_seconds").eq("exam_id", examId).not("graded_at", "is", null),
  );
  const names = new Map((await allStudents()).map((s) => [s.id, s.name]));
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
      <h1 className="h1 break-words">{exam.title}</h1>
      <section className="card space-y-3">
        <h2 className="font-semibold">Score out of {formatMarks(max)}</h2>
        {standings.map((s) => (
          <div key={s.name}>
            <div className="flex justify-between text-sm"><span>{s.name}{s.name === student.name && " (you)"}</span><b className="tabular-nums">{formatMarks(s.score)}</b></div>
            <div className="mt-1 h-3 rounded bg-raised"><div className="h-3 rounded bg-accent" style={{ width: `${Math.max(0, Math.min(100, (s.score / max) * 100))}%` }} /></div>
          </div>
        ))}
      </section>
      <section className="card overflow-x-auto p-0 sm:p-0">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="text-muted">
            <tr>{["Rank", "Student", "Score", "Accuracy", "Correct", "Incorrect", "Time", "Relative"].map((h) => <th key={h} className="px-3 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="tabular-nums">
            {standings.map((s) => (
              <tr key={s.name} className="border-t border-line">
                <td className="px-3 py-3">{s.position}</td>
                <td className="px-3 py-3 font-semibold">{s.name}</td>
                <td className="px-3 py-3">{formatMarks(s.score)}</td>
                <td className="px-3 py-3">{formatMarks(s.accuracy)}%</td>
                <td className="px-3 py-3 text-good">{s.correct}</td>
                <td className="px-3 py-3 text-bad">{s.incorrect}</td>
                <td className="px-3 py-3 whitespace-nowrap">{formatDuration(s.seconds)}</td>
                <td className="px-3 py-3">{s.relative}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {waiting.length > 0 && <p className="text-sm text-muted">Not submitted yet: {waiting.join(", ")}. Reload this page after they finish.</p>}
    </>
  );
}
