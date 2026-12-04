import { NextResponse } from "next/server";
import { body, fail, isUuid, withStudent } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import { cleanAnswer } from "@/lib/grading";
import type { QuestionType } from "@/lib/types";

export function PUT(req: Request, ctx: { params: Promise<{ attemptId: string }> }) {
  return withStudent(req, async (student) => {
    const { attemptId } = await ctx.params;
    const input = await body(req);
    if (!isUuid(attemptId) || !isUuid(input.questionId)) return fail("Invalid request.");
    const question = unwrap<{ type: QuestionType } | null>(
      await db().from("exam_questions").select("type").eq("id", input.questionId).maybeSingle(),
    );
    if (!question) return fail("Question not found.", 404);
    const answer = cleanAnswer(question.type, input.answer);
    if (answer === undefined) return fail("Invalid answer.");

    // Ownership, deadline and submission state are all checked inside the database.
    const status = unwrap<string>(
      await db().rpc("save_response", {
        p_attempt: attemptId,
        p_student: student.id,
        p_question: input.questionId,
        p_answer: answer,
        p_marked: input.marked === true,
      }),
    );
    if (status === "closed") return fail("This attempt is closed.", 409);
    if (status !== "saved") return fail("Attempt not found.", 404);
    return NextResponse.json({ ok: true });
  });
}
