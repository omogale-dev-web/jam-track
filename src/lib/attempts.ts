import "server-only";
import { db, unwrap } from "./db";
import { grade, type GradableQuestion } from "./grading";
import type { Answer, Attempt } from "./types";

async function gradeAttempt(attempt: Pick<Attempt, "id" | "exam_id">) {
  const questions = unwrap<GradableQuestion[]>(
    await db().from("exam_questions").select("id,type,correct,marks,negative_marks").eq("exam_id", attempt.exam_id),
  );
  const saved = unwrap<{ question_id: string; answer: Answer | null }[]>(
    await db().from("exam_responses").select("question_id,answer").eq("attempt_id", attempt.id),
  );
  const { summary, responses } = grade(questions, new Map(saved.map((r) => [r.question_id, r.answer])));
  unwrap(await db().rpc("record_grade", { p_attempt: attempt.id, p_summary: summary, p_responses: responses }));
}

/**
 * Submits attempts whose deadline has passed and grades anything closed but not
 * yet graded. Called before pages that show attempts, so no background job is needed.
 */
export async function settleAttempts() {
  unwrap(await db().rpc("close_expired_attempts"));
  const pending = unwrap<Pick<Attempt, "id" | "exam_id">[]>(
    await db().from("exam_attempts").select("id,exam_id").not("submitted_at", "is", null).is("graded_at", null),
  );
  for (const attempt of pending) await gradeAttempt(attempt);
}

/** True when an attempt is past its deadline or waiting to be graded. One cheap query. */
async function needsSettling(): Promise<boolean> {
  const open = unwrap<Pick<Attempt, "submitted_at" | "deadline">[]>(
    await db().from("exam_attempts").select("submitted_at,deadline").is("graded_at", null),
  );
  const now = Date.now();
  return open.some((a) => a.submitted_at !== null || new Date(a.deadline).getTime() + 3000 <= now);
}

/**
 * Settles first only when needed, then reads. The check must finish before the read
 * starts: Next.js reuses the answer to an identical request made in the same render,
 * so a read started early would return the old data again.
 */
export async function readSettled<T>(read: () => Promise<T>): Promise<T> {
  if (await needsSettling()) await settleAttempts();
  return read();
}

export async function submitAttempt(attempt: Pick<Attempt, "id" | "exam_id">) {
  unwrap(await db().rpc("close_attempt", { p_attempt: attempt.id }));
  await gradeAttempt(attempt);
}
