import Link from "next/link";
import { DeleteTestButton } from "@/components/DeleteTestButton";
import { EditTimeButton } from "@/components/EditTimeButton";
import { RetakeButton } from "@/components/RetakeButton";
import { Empty, formatDate, formatMarks } from "@/components/ui";
import { overview } from "@/lib/data";
import { requireStudent } from "@/lib/session";
import { TestTabs } from "./TestTabs";

type Rows = Awaited<ReturnType<typeof overview>>["rows"];

const STUDENTS = ["Om", "Nandini", "Palak"] as const;

function TestList({ rows, done, canEdit }: { rows: Rows; done: boolean; canEdit: boolean }) {
  if (rows.length === 0) {
    return done ? <Empty text="Nothing here yet. Submitted tests move here a few hours after they are created." /> : <Empty text="No tests are waiting for you." href="/generate" action="Generate one with AI" />;
  }
  return (
    <ul className="stagger grid gap-3">
      {rows.map(({ exam, attempt, creator, submittedBy }) => {
        const finished = Boolean(attempt?.submitted_at);
        return (
          <li key={exam.id} className="card lift flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 grow">
              <div className="font-semibold break-words">{exam.title}</div>
              <div className="mt-1 text-sm text-muted">
                {exam.question_count} questions · {exam.duration_minutes} min · {formatMarks(exam.max_score)} marks · by {creator} · {formatDate(exam.created_at)}
              </div>
              {finished && <div className="mt-1 text-sm">Your score: <b>{formatMarks(attempt!.score ?? 0)} / {formatMarks(exam.max_score)}</b></div>}
              {!done && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs" aria-label="Who has submitted">
                  {STUDENTS.map((n) => {
                    const yes = submittedBy.includes(n);
                    return (
                      <span key={n} className={`rounded-full border px-2 py-0.5 ${yes ? "border-good/50 text-good" : "border-line text-muted"}`}>
                        {yes ? "✓" : "…"} {n}: {yes ? "submitted" : "not yet"}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 sm:flex-nowrap">
              {finished ? (
                <>
                  <Link className="btn-ghost grow" href={`/results/${attempt!.id}`}>Result</Link>
                  <Link className="btn-ghost grow" href={`/compare/${exam.id}`}>Compare</Link>
                  <RetakeButton examId={exam.id} />
                </>
              ) : (
                <Link className="btn-primary grow" href={`/exam/${exam.id}`}>{attempt ? "Resume" : "Open"}</Link>
              )}
              {canEdit && <EditTimeButton examId={exam.id} minutes={exam.duration_minutes} />}
              {canEdit && <DeleteTestButton examId={exam.id} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default async function Tests({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  const student = await requireStudent();
  const { created } = await searchParams;
  const data = await overview(student.id);
  return (
    <>
      <h1 className="h1">Tests</h1>
      {created && data.rows.some((r) => r.exam.id === created) && (
        <div role="status" className="card pop flex flex-wrap items-center gap-3 border-lime">
          <div className="min-w-0 grow">
            <div className="font-semibold">Test created</div>
            <div className="text-sm text-muted">It is waiting in Available. The timer starts only when you press Start examination.</div>
          </div>
          <Link className="btn-primary" href={`/exam/${created}`}>Open now</Link>
        </div>
      )}
      <TestTabs
        availableCount={data.available.length}
        completedCount={data.completed.length}
        available={<TestList rows={data.available} done={false} canEdit={student.name === "Om"} />}
        completed={<TestList rows={data.completed} done canEdit={student.name === "Om"} />}
      />
    </>
  );
}
