import Link from "next/link";
import { Empty, formatDate, formatMarks } from "@/components/ui";
import { analyseTopics, MIN_QUESTIONS, type Level } from "@/lib/analytics";
import { overview } from "@/lib/data";
import { selectIn } from "@/lib/db";
import { requireStudent } from "@/lib/session";

const TONE: Record<Level, string> = { Strong: "text-good", Developing: "text-warn", Weak: "text-bad", "Not enough data": "text-muted" };
const BAR: Record<Level, string> = { Strong: "bg-good", Developing: "bg-warn", Weak: "bg-bad", "Not enough data": "bg-muted" };

export default async function Results() {
  const student = await requireStudent();
  const { submitted: completed } = await overview(student.id);
  if (!completed.length) {
    return (<><h1 className="h1">My Results</h1><Empty text="Submit a test to see your results and topic strengths." href="/tests" action="Go to tests" /></>);
  }
  // Only this student's attempts, and only submitted ones.
  const [responses, questions] = await Promise.all([
    selectIn<{ question_id: string; is_correct: boolean | null }>(
      "exam_responses", "question_id,is_correct", "attempt_id", completed.map((r) => r.attempt!.id),
    ),
    selectIn<{ id: string; topic: string }>("exam_questions", "id,topic", "exam_id", completed.map((r) => r.exam.id)),
  ]);
  const outcome = new Map(responses.map((r) => [r.question_id, r.is_correct]));
  const topics = analyseTopics(questions.map((q) => ({ topic: q.topic, is_correct: outcome.get(q.id) ?? null })));
  const names = (level: Level) => topics.filter((t) => t.level === level).map((t) => t.topic).join(", ") || "None yet";

  return (
    <>
      <h1 className="h1">My Results</h1>
      <section className="card">
        <h2 className="font-semibold">Strengths and weaknesses</h2>
        <p className="mt-2 text-sm"><b className="text-good">Strong topics:</b> {names("Strong")}</p>
        <p className="text-sm"><b className="text-bad">Weak topics:</b> {names("Weak")}</p>
        <ul className="mt-4 divide-y divide-line">
          {topics.map((t) => (
            <li key={t.topic} className="py-3">
              <div className="flex justify-between gap-3">
                <span className="font-medium">{t.topic}</span>
                <span className={`shrink-0 text-sm font-semibold ${TONE[t.level]}`}>{t.level}</span>
              </div>
              <div className="mt-2 h-2 rounded bg-raised"><div className={`grow-x h-2 rounded ${BAR[t.level]}`} style={{ width: `${t.accuracy}%` }} /></div>
              <div className="mt-1 text-sm text-muted">{t.accuracy}% accuracy · {t.correct} of {t.questions} correct · {t.questions - t.attempted} unanswered</div>
              <div className="text-sm">{t.suggestion}</div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">Topic accuracy counts unanswered questions as not correct. Strong is 70% or more, Weak is below 40%, and a rating needs at least {MIN_QUESTIONS} questions.</p>
      </section>
      <section className="stagger space-y-3">
        <h2 className="font-semibold">Examination history</h2>
        {completed.map(({ exam, attempt }) => (
          <Link key={exam.id} href={`/results/${attempt!.id}`} className="card lift flex items-center justify-between gap-3">
            <span className="min-w-0"><span className="block font-medium break-words">{exam.title}</span><span className="text-sm text-muted">{formatDate(attempt!.submitted_at!)}</span></span>
            <span className="shrink-0 text-right tabular-nums">
              <b>{formatMarks(attempt!.score ?? 0)} / {formatMarks(exam.max_score)}</b>
              <span className="block text-sm text-muted">{formatMarks(attempt!.accuracy ?? 0)}% accuracy</span>
            </span>
          </Link>
        ))}
      </section>
    </>
  );
}
