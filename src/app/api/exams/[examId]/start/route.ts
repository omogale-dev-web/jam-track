import { NextResponse } from "next/server";
import { fail, isUuid, withStudent } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import type { Attempt } from "@/lib/types";

export function POST(req: Request, ctx: { params: Promise<{ examId: string }> }) {
  return withStudent(req, async (student) => {
    const { examId } = await ctx.params;
    if (!isUuid(examId)) return fail("Examination not found.", 404);
    const rows = unwrap<Attempt[]>(await db().rpc("start_attempt", { p_exam: examId, p_student: student.id }));
    return rows.length ? NextResponse.json({ attemptId: rows[0].id }) : fail("Examination not found.", 404);
  });
}
