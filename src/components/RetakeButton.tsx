"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RotateCcw } from "lucide-react";

/** Starts the test again from question 1. The new score replaces the old one. */
export function RetakeButton({ examId, className = "btn-ghost grow" }: { examId: string; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function retake() {
    if (!window.confirm("Retake this test from the start? The timer starts now, and your new score will replace your old one.")) return;
    setBusy(true);
    const res = await fetch(`/api/exams/${examId}/retake`, { method: "POST" }).catch(() => null);
    if (res?.ok) return router.push(`/exam/${examId}`);
    if (res?.status === 401) return router.replace("/login");
    window.alert("Could not start the retake. Please try again.");
    setBusy(false);
  }
  return (
    <button type="button" className={className} onClick={retake} disabled={busy}>
      <RotateCcw className="size-4" />{busy ? "Starting…" : "Retake"}
    </button>
  );
}
