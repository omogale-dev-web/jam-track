import Link from "next/link";
import { Empty, formatDate, formatMarks } from "@/components/ui";
import { overview } from "@/lib/data";
import { requireStudent } from "@/lib/session";

export default async function Tests({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const student = await requireStudent();
  const done = (await searchParams).tab === "completed";
  const data = await overview(student.id);
  const rows = done ? data.completed : data.available;
  const tab = (active: boolean) => `btn ${active ? "bg-raised text-text" : "text-muted"}`;
  return (
    <>
      <h1 className="h1">Tests</h1>
      <div className="flex gap-2">
        <Link href="/tests" className={tab(!done)}>Available ({data.available.length})</Link>
        <Link href="/tests?tab=completed" className={tab(done)}>Completed ({data.completed.length})</Link>
      </div>
      {rows.length === 0 &&
        (done ? <Empty text="You have not submitted a test yet." /> : <Empty text="No tests are waiting for you." href="/generate" action="Generate one with AI" />)}
      <ul className="space-y-3">
        {rows.map(({ exam, attempt, creator }) => (
          <li key={exam.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center">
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
    </>
  );
}
