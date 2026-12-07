import { NextResponse } from "next/server";
import { body, fail, isUuid, withStudent } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import { LIMITS } from "@/lib/types";

/** Only Om can change a test's duration. Questions are never edited. Attempts already running keep their own deadline. */
export function PATCH(req: Request, ctx: { params: Promise<{ examId: string }> }) {
  return withStudent(req, async (student) => {
    if (student.name !== "Om") return fail("Only Om can edit a test.", 403);
    const { examId } = await ctx.params;
    if (!isUuid(examId)) return fail("Examination not found.", 404);
    const minutes = Number((await body(req)).minutes);
    if (!Number.isInteger(minutes) || minutes < LIMITS.minMinutes || minutes > LIMITS.maxMinutes) {
      return fail(`Duration must be a whole number from ${LIMITS.minMinutes} to ${LIMITS.maxMinutes} minutes.`);
    }
    const exam = unwrap<{ id: string } | null>(await db().from("exams").select("id").eq("id", examId).maybeSingle());
    if (!exam) return fail("Examination not found.", 404);
    unwrap(await db().from("exams").update({ duration_minutes: minutes }).eq("id", examId));
    return NextResponse.json({ minutes });
  });
}

/** Only Om can delete a test. Its questions, attempts and answers are removed with it. */
export function DELETE(req: Request, ctx: { params: Promise<{ examId: string }> }) {
  return withStudent(req, async (student) => {
    if (student.name !== "Om") return fail("Only Om can delete a test.", 403);
    const { examId } = await ctx.params;
    if (!isUuid(examId)) return fail("Examination not found.", 404);
    unwrap(await db().from("exams").delete().eq("id", examId));
    return NextResponse.json({ ok: true });
  });
}
