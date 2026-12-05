import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { Empty, formatDate, formatMarks } from "@/components/ui";
import { settleAttempts } from "@/lib/attempts";
import { allStudents } from "@/lib/data";
import { db, unwrap } from "@/lib/db";
import { COLORS } from "@/lib/people";
import { requireStudent } from "@/lib/session";
import { STUDENT_NAMES, type Attempt, type Exam } from "@/lib/types";

type Total = Pick<Attempt, "exam_id" | "student_id" | "score" | "submitted_at">;

export default async function CompareList() {
  const student = await requireStudent();
  await settleAttempts();
  // Totals only. These reads run together to keep the page quick.
  const [examResult, attemptResult, students] = await Promise.all([
    db().from("exams").select("*"),
    db().from("exam_attempts").select("exam_id,student_id,score,submitted_at").not("graded_at", "is", null),
    allStudents(),
  ]);
  const attempts = unwrap<Total[]>(attemptResult);
  const names = new Map(students.map((s) => [s.id, s.name]));
  const mine = new Map(attempts.filter((a) => a.student_id === student.id).map((a) => [a.exam_id, a]));
  // A student sees scores only for examinations they have submitted themselves.
  const exams = unwrap<Exam[]>(examResult)
    .filter((e) => mine.has(e.id))
    .sort((a, b) => mine.get(b.id)!.submitted_at!.localeCompare(mine.get(a.id)!.submitted_at!));

  return (
    <>
      <div>
        <h1 className="h1">Performance Comparison</h1>
        <p className="mt-1 text-sm text-muted">Tests appear here after you submit them.</p>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {STUDENT_NAMES.map((n) => (
          <span key={n} className="flex items-center gap-1.5">
            <span className="size-3 rounded-full" style={{ background: COLORS[n] }} />{n}{n === student.name && " (you)"}
          </span>
        ))}
      </div>
      {!exams.length && <Empty text="Nothing to compare yet." href="/tests" action="Go to tests" />}
      <div className={`stagger grid gap-3 ${exams.length > 1 ? "md:grid-cols-2" : ""}`}>
        {exams.map((exam) => {
          const scores = new Map(attempts.filter((a) => a.exam_id === exam.id).map((a) => [names.get(a.student_id)!, Number(a.score)]));
          const best = Math.max(...scores.values());
          return (
            <Link key={exam.id} href={`/compare/${exam.id}`} className="card lift block">
              <div className="flex items-start gap-2">
                <div className="min-w-0 grow">
                  <div className="font-semibold break-words">{exam.title}</div>
                  <div className="text-xs text-muted">{formatDate(mine.get(exam.id)!.submitted_at!)} · {scores.size} of 3 submitted</div>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted" />
              </div>
              <div className="mt-3 space-y-2">
                {STUDENT_NAMES.map((n) => {
                  const score = scores.get(n);
                  const share = score === undefined ? 0 : Math.max(0, Math.min(100, (score / Number(exam.max_score)) * 100));
                  return (
                    <div key={n} className="flex items-center gap-2 text-sm">
                      <span className="w-16 shrink-0 text-muted">{n}</span>
                      <span className="h-2.5 grow overflow-hidden rounded-full bg-raised">
                        <span className="grow-x block h-full rounded-full" style={{ width: `${share}%`, background: COLORS[n] }} />
                      </span>
                      <span className="flex w-16 shrink-0 items-center justify-end gap-1 tabular-nums">
                        {score !== undefined && score === best && scores.size > 1 && <Trophy aria-label="Top score" className="size-3.5 text-warn" />}
                        {score === undefined ? <span className="text-muted">—</span> : formatMarks(score)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 text-right text-xs text-muted">out of {formatMarks(exam.max_score)}</div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
