"use client";
import { useSearchParams } from "next/navigation";

interface Props {
  availableCount: number;
  completedCount: number;
  available: React.ReactNode;
  completed: React.ReactNode;
}

/** Both lists arrive with the page, so switching tabs needs no server request. */
export function TestTabs({ availableCount, completedCount, available, completed }: Props) {
  const done = useSearchParams().get("tab") === "completed";
  const tab = (active: boolean) => `btn ${active ? "dark-surface" : "border border-line bg-panel/70 text-muted"}`;
  // Next.js keeps useSearchParams in step with the native history API.
  const show = (url: string) => window.history.replaceState(null, "", url);
  return (
    <>
      <div className="flex gap-2">
        <button type="button" aria-pressed={!done} className={tab(!done)} onClick={() => show("/tests")}>Available ({availableCount})</button>
        <button type="button" aria-pressed={done} className={tab(done)} onClick={() => show("/tests?tab=completed")}>Completed ({completedCount})</button>
      </div>
      {done ? completed : available}
    </>
  );
}
