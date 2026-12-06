import "server-only";
import { readSettled } from "./attempts";
import { db, unwrap } from "./db";
import { OPEN_HOURS, type Attempt, type Exam, type Student } from "./types";

export async function allStudents(): Promise<Student[]> {
  return unwrap<Student[]>(await db().from("students").select("id,name"));
}

/** All examinations with this student's own attempt, and who has submitted each one. */
export async function overview(studentId: string) {
  const [exams, attempts, students, submitted] = await readSettled(() =>
    Promise.all([
      db().from("exams").select("*").order("created_at", { ascending: false }),
      db().from("exam_attempts").select("*").eq("student_id", studentId),
      allStudents(),
      // Only who has submitted: no scores and no answers.
      db().from("exam_attempts").select("exam_id,student_id").not("submitted_at", "is", null),
    ]),
  );
  const names = new Map(students.map((s) => [s.id, s.name]));
  const mine = new Map(unwrap<Attempt[]>(attempts).map((a) => [a.exam_id, a]));
  const who = new Map<string, Set<string>>();
  for (const r of unwrap<{ exam_id: string; student_id: string }[]>(submitted)) {
    who.set(r.exam_id, (who.get(r.exam_id) ?? new Set()).add(names.get(r.student_id) ?? ""));
  }
  const cutoff = Date.now() - OPEN_HOURS * 3600_000;
  const rows = unwrap<Exam[]>(exams).map((exam) => ({
    exam,
    attempt: mine.get(exam.id),
    creator: names.get(exam.created_by) ?? "",
    submittedBy: [...(who.get(exam.id) ?? [])],
    recent: new Date(exam.created_at).getTime() > cutoff,
  }));
  const submittedByMe = (r: (typeof rows)[number]) => Boolean(r.attempt?.submitted_at);
  return {
    rows,
    todo: rows.filter((r) => !submittedByMe(r)),
    submittedCount: rows.filter(submittedByMe).length,
    // Stays here until it is old enough, so everyone can see who has taken it.
    available: rows.filter((r) => !submittedByMe(r) || r.recent),
    // Everything this student has submitted, newest first (used by Results).
    submitted: rows
      .filter(submittedByMe)
      .sort((a, b) => b.attempt!.submitted_at!.localeCompare(a.attempt!.submitted_at!)),
    completed: rows
      .filter((r) => submittedByMe(r) && !r.recent)
      .sort((a, b) => b.attempt!.submitted_at!.localeCompare(a.attempt!.submitted_at!)),
  };
}
