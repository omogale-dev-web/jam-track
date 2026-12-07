"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clock } from "lucide-react";
import { LIMITS } from "@/lib/types";

/** Shown to Om only: change how long the test lasts. */
export function EditTimeButton({ examId, minutes }: { examId: string; minutes: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function edit() {
    const answer = window.prompt(`New duration in minutes (${LIMITS.minMinutes} to ${LIMITS.maxMinutes}).\nAttempts already started keep their old time.`, String(minutes));
    if (answer === null) return;
    const value = Number(answer.trim());
    if (!Number.isInteger(value) || value < LIMITS.minMinutes || value > LIMITS.maxMinutes) {
      return window.alert(`Please enter a whole number from ${LIMITS.minMinutes} to ${LIMITS.maxMinutes}.`);
    }
    setBusy(true);
    const res = await fetch(`/api/exams/${examId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ minutes: value }),
    }).catch(() => null);
    if (res?.ok) return window.location.reload();
    if (res?.status === 401) return router.replace("/login");
    window.alert("Could not change the time. Please try again.");
    setBusy(false);
  }
  return (
    <button type="button" onClick={edit} disabled={busy} className="btn-ghost min-h-11">
      <Clock className="size-4" />{busy ? "Saving…" : "Edit time"}
    </button>
  );
}
