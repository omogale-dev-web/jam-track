import Link from "next/link";
import { Empty, formatDate, formatMarks } from "@/components/ui";
import { overview } from "@/lib/data";
import { requireStudent } from "@/lib/session";
import { TestTabs } from "./TestTabs";

type Rows = Awaited<ReturnType<typeof overview>>["rows"];

function TestList({ rows, done }: { rows: Rows; done: boolean }) {
  if (rows.length === 0) {
    return done ? <Empty text="You have not submitted a test yet." /> : <Empty text="No tests are waiting for you." href="/generate" action="Generate one with AI" />;
  }
  return (
    <ul className="stagger grid gap-3">
      {rows.map(({ exam, attempt, creator }) => (
        <li key={exam.id} className="card lift flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 grow">
            <div className="font-semibold break-words">{exam.title}</div>
            <div className="mt-1 text-sm text-muted">
              {exam.question_count} questions · {exam.duration_minutes} min · {formatMarks(exam.max_score)} marks · by {creator} · {formatDate(exam.created_at)}
            </div>
            {done && <div className="mt-1 text-sm">Your score: <b>{formatMarks(attempt!.score ?? 0)} / {formatMarks(exam.max_score)}</b></div>}
          </div>
          {done ? (
            <div className="flex gap-2">
              <Link className="btn-ghost grow" href={`/results/${attempt!.id}`}>Result</Link>
              <Link className="btn-ghost grow" href={`/compare/${exam.id}`}>Compare</Link>
            </div>
          ) : (
            <Link className="btn-primary" href={`/exam/${exam.id}`}>{attempt ? "Resume" : "Open"}</Link>
          )}
        </li>
      ))}
    </ul>
  );
}

export default async function Tests() {
  const student = await requireStudent();
  const data = await overview(student.id);
  return (
    <>
      <h1 className="h1">Tests</h1>
      <TestTabs
        availableCount={data.available.length}
        completedCount={data.completed.length}
        available={<TestList rows={data.available} done={false} />}
        completed={<TestList rows={data.completed} done />}
      />
    </>
  );
}
