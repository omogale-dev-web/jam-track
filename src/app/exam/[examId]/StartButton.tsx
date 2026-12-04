"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Play } from "lucide-react";

export function StartButton({ examId }: { examId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function start() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/exams/${examId}/start`, { method: "POST" }).catch(() => null);
    if (res?.ok) return router.refresh();
    if (res?.status === 401) return router.replace("/login");
    setError("Could not start the test. Please try again.");
    setBusy(false);
  }
  return (
    <>
      <button className="btn-primary w-full" onClick={start} disabled={busy}><Play className="size-4" />{busy ? "Starting…" : "Start examination"}</button>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </>
  );
}
