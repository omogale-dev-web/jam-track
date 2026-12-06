import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatMarks } from "@/components/ui";
import { isUuid } from "@/lib/api";
import { settleAttempts } from "@/lib/attempts";
import { db, unwrap } from "@/lib/db";
import { requireStudent } from "@/lib/session";
import { PUBLIC_QUESTION_COLUMNS, type Attempt, type Exam, type PublicQuestion, type ResponseRow } from "@/lib/types";
import { ExamRunner } from "./ExamRunner";
import { StartButton } from "./StartButton";

export default async function ExamPage({ params }: { params: Promise<{ examId: string }> }) {
  const student = await requireStudent();
  const { examId } = await params;
  if (!isUuid(examId)) notFound();
  await settleAttempts();
  const [examResult, attemptResult] = await Promise.all([
    db().from("exams").select("*").eq("id", examId).maybeSingle(),
    db().from("exam_attempts").select("*").eq("exam_id", examId).eq("student_id", student.id).maybeSingle(),
  ]);
  const exam = unwrap<Exam | null>(examResult);
  if (!exam) notFound();
  const attempt = unwrap<Attempt | null>(attemptResult);
  if (attempt?.submitted_at) redirect(`/results/${attempt.id}`);

  if (!attempt) {
    return (
      <main className="stagger mx-auto max-w-lg space-y-4 px-3 py-8">
        <Link href="/tests" className="text-sm text-accent">← Back to tests</Link>
        <div className="card space-y-4">
          <h1 className="h1 break-words">{exam.title}</h1>
          <p className="text-muted">{exam.question_count} questions · {exam.duration_minutes} minutes · {formatMarks(exam.max_score)} marks</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>MCQ: one correct option. A wrong answer loses one third of the marks.</li>
            <li>MSQ: one or more correct options. All and only the correct ones must be chosen. No negative marks.</li>
            <li>NAT: type a number. No negative marks.</li>
            <li>The timer starts now and keeps running even if you close the page.</li>
            <li>Answers save automatically. You can retake the test later from the Tests page: it starts from question 1 and the new score replaces the old one.</li>
          </ul>
          <StartButton examId={exam.id} />
        </div>
      </main>
    );
  }

  // Only public columns are read: no keys, explanations or topics reach the browser.
  const [questionResult, savedResult] = await Promise.all([
    db().from("exam_questions").select(PUBLIC_QUESTION_COLUMNS).eq("exam_id", examId).order("position"),
    db().from("exam_responses").select("question_id,answer,marked").eq("attempt_id", attempt.id),
  ]);
  const questions = unwrap<PublicQuestion[]>(questionResult);
  const saved = unwrap<Pick<ResponseRow, "question_id" | "answer" | "marked">[]>(savedResult);
  return (
    <ExamRunner
      key={attempt.id}
      title={exam.title}
      attemptId={attempt.id}
      questions={questions}
      saved={saved}
      remainingMs={Math.max(0, new Date(attempt.deadline).getTime() - Date.now())}
    />
  );
}
