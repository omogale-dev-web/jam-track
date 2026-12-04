import "server-only";
import { settleAttempts } from "./attempts";
import { db, unwrap } from "./db";
import type { Attempt, Exam, Student } from "./types";

export async function allStudents(): Promise<Student[]> {
  return unwrap<Student[]>(await db().from("students").select("id,name"));
}

/** All examinations with this student's own attempt, if any. */
export async function overview(studentId: string) {
  await settleAttempts();
  const [examResult, attemptResult, students] = await Promise.all([
    db().from("exams").select("*").order("created_at", { ascending: false }),
    db().from("exam_attempts").select("*").eq("student_id", studentId),
    allStudents(),
  ]);
  const exams = unwrap<Exam[]>(examResult);
  const attempts = unwrap<Attempt[]>(attemptResult);
  const names = new Map(students.map((s) => [s.id, s.name]));
  const mine = new Map(attempts.map((a) => [a.exam_id, a]));
  const rows = exams.map((exam) => ({ exam, attempt: mine.get(exam.id), creator: names.get(exam.created_by) ?? "" }));
  return {
    rows,
    available: rows.filter((r) => !r.attempt?.submitted_at),
    completed: rows
      .filter((r) => r.attempt?.submitted_at)
      .sort((a, b) => b.attempt!.submitted_at!.localeCompare(a.attempt!.submitted_at!)),
  };
}
