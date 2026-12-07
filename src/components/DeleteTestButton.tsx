"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";

/** Shown to Om only. Removes the test for everyone, so it asks first. */
export function DeleteTestButton({ examId }: { examId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm("Delete this test for everyone? All questions and everyone's answers and results for it will be deleted too. This cannot be undone.")) return;
    setBusy(true);
    const res = await fetch(`/api/exams/${examId}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) return window.location.reload();
    if (res?.status === 401) return router.replace("/login");
    window.alert("Could not delete the test. Please try again.");
    setBusy(false);
  }
  return (
    <button type="button" onClick={remove} disabled={busy} aria-label="Delete test" className="btn-ghost min-h-11 text-bad">
      <Trash2 className="size-4" />{busy ? "Deleting…" : "Delete"}
    </button>
  );
}
