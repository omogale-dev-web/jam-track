import { NextResponse } from "next/server";
import { fail, isUuid, withStudent } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import type { Attempt } from "@/lib/types";

/**
 * Starts a fresh attempt. The student's own finished attempt is deleted (its answers go with it),
 * so the new one replaces it on every screen. An attempt still in progress is never touched.
 */
export function POST(req: Request, ctx: { params: Promise<{ examId: string }> }) {
  return withStudent(req, async (student) => {
    const { examId } = await ctx.params;
    if (!isUuid(examId)) return fail("Examination not found.", 404);
    unwrap(
      await db().from("exam_attempts").delete()
        .eq("exam_id", examId).eq("student_id", student.id).not("graded_at", "is", null),
    );
    // Creates the new attempt, or returns the one already running if the button was pressed twice.
    const rows = unwrap<Attempt[]>(await db().rpc("start_attempt", { p_exam: examId, p_student: student.id }));
    return rows.length ? NextResponse.json({ attemptId: rows[0].id }) : fail("Examination not found.", 404);
  });
}
