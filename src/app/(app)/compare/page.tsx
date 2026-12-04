import Link from "next/link";
import { Empty, formatMarks } from "@/components/ui";
import { overview } from "@/lib/data";
import { db, unwrap } from "@/lib/db";
import { requireStudent } from "@/lib/session";

export default async function CompareList() {
  const student = await requireStudent();
  const { completed } = await overview(student.id);
  const others = completed.length
    ? unwrap<{ exam_id: string }[]>(
        await db().from("exam_attempts").select("exam_id").in("exam_id", completed.map((r) => r.exam.id)).not("submitted_at", "is", null),
      )
    : [];
  return (
    <>
      <h1 className="h1">Performance Comparison</h1>
      <p className="text-sm text-muted">You can compare a test after you have submitted it.</p>
      {!completed.length && <Empty text="Nothing to compare yet." href="/tests" action="Go to tests" />}
      {completed.map(({ exam, attempt }) => (
        <Link key={exam.id} href={`/compare/${exam.id}`} className="card flex items-center justify-between gap-3 hover:bg-raised">
          <span className="min-w-0 font-medium break-words">{exam.title}</span>
          <span className="shrink-0 text-right text-sm text-muted">
            {others.filter((o) => o.exam_id === exam.id).length} of 3 submitted
            <span className="block">You: {formatMarks(attempt!.score ?? 0)}</span>
          </span>
        </Link>
      ))}
    </>
  );
}
