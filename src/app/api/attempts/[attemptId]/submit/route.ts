import { NextResponse } from "next/server";
import { fail, isUuid, withStudent } from "@/lib/api";
import { submitAttempt } from "@/lib/attempts";
import { db, unwrap } from "@/lib/db";
import type { Attempt } from "@/lib/types";

export function POST(req: Request, ctx: { params: Promise<{ attemptId: string }> }) {
  return withStudent(req, async (student) => {
    const { attemptId } = await ctx.params;
    if (!isUuid(attemptId)) return fail("Attempt not found.", 404);
    const attempt = unwrap<Attempt | null>(
      await db().from("exam_attempts").select("*").eq("id", attemptId).eq("student_id", student.id).maybeSingle(),
    );
    if (!attempt) return fail("Attempt not found.", 404);
    await submitAttempt(attempt);
    return NextResponse.json({ attemptId });
  });
}
