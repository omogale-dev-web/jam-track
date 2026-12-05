import { NextResponse } from "next/server";
import { body, fail, withStudent } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import { generateQuestions, parseConfig } from "@/lib/generator";
import { GenerationError } from "@/lib/groq";
import { MIXED_TOPIC, topicsFor } from "@/lib/types";

export const maxDuration = 300;

const busy = new Set<string>(); // stops double-clicks spending tokens twice

export function POST(req: Request) {
  return withStudent(req, async (student) => {
    const config = parseConfig(await body(req));
    if (typeof config === "string") return fail(config);
    if (busy.has(student.id)) return fail("An examination is already being generated for you.", 409);
    busy.add(student.id);
    try {
      let query = db().from("exam_questions").select("statement").limit(150);
      if (config.topic !== MIXED_TOPIC) query = query.in("topic", [...topicsFor(config.topic)]);
      const previous = unwrap<{ statement: string }[]>(await query).map((r) => r.statement);

      const questions = await generateQuestions(config, previous);
      const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date());
      const id = unwrap<string>(
        await db().rpc("create_exam", {
          p_exam: {
            title: `${config.subtopic ?? config.topic} · ${config.difficulty} · ${date}`,
            topic: config.topic,
            subtopic: config.subtopic,
            difficulty: config.difficulty,
            duration_minutes: config.minutes,
            max_score: questions.reduce((sum, q) => sum + q.marks, 0),
            created_by: student.id,
          },
          p_questions: questions.map((q, i) => ({ ...q, position: i + 1 })),
        }),
      );
      return NextResponse.json({ examId: id });
    } catch (e) {
      if (e instanceof GenerationError) return fail(e.message, 502);
      if (e instanceof Error && e.name === "TimeoutError") return fail("The AI service timed out. Please try again.", 504);
      throw e;
    } finally {
      busy.delete(student.id);
    }
  });
}
