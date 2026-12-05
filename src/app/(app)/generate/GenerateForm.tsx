"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { DIFFICULTIES, LIMITS, MIXED_TOPIC, QUESTION_TYPES, SYLLABUS, type QuestionType } from "@/lib/types";

const TYPE_HELP: Record<QuestionType, string> = { MCQ: "one correct", MSQ: "one or more", NAT: "numerical" };

export function GenerateForm() {
  const router = useRouter();
  const [types, setTypes] = useState<QuestionType[]>(["MCQ", "MSQ", "NAT"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(form), types }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) return router.replace("/login");
      if (!res.ok) throw new Error(data.error || "Generation did not finish. Check the Tests page before trying again.");
      router.push(`/exam/${data.examId}`);
    } catch (err) {
      setError(err instanceof TypeError ? "Connection lost. Check the Tests page before trying again." : (err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <label className="block text-sm font-medium">Topic
          <select name="topic" className="field mt-1" defaultValue={MIXED_TOPIC}>
            <option>{MIXED_TOPIC}</option>
            {Object.entries(SYLLABUS).map(([section, topics], i) => (
              <optgroup key={section} label={`Section ${i + 1}: ${section}`}>
                <option value={section}>All of {section}</option>
                {topics.map((t) => <option key={t}>{t}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">Subtopic <span className="text-muted">(optional)</span>
          <input name="subtopic" maxLength={LIMITS.maxSubtopic} className="field mt-1" placeholder="e.g. Eigenvalues" />
        </label>
        <label className="block text-sm font-medium">Difficulty
          <select name="difficulty" className="field mt-1" defaultValue="Medium">
            {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <div>
          <div className="text-sm font-medium">Question types</div>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {QUESTION_TYPES.map((t) => {
              const on = types.includes(t);
              return (
                <button key={t} type="button" aria-pressed={on}
                  onClick={() => setTypes(on ? types.filter((x) => x !== t) : [...types, t])}
                  className={`min-h-14 rounded-lg border text-sm font-semibold ${on ? "border-accent bg-accent/15" : "border-line text-muted"}`}>
                  {t}<span className="block text-xs font-normal">{TYPE_HELP[t]}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium">Questions
            <input name="count" type="number" inputMode="numeric" required min={LIMITS.minQuestions} max={LIMITS.maxQuestions} defaultValue={6} className="field mt-1" />
          </label>
          <label className="block text-sm font-medium">Duration (minutes)
            <input name="minutes" type="number" inputMode="numeric" required min={LIMITS.minMinutes} max={LIMITS.maxMinutes} defaultValue={20} className="field mt-1" />
          </label>
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <button className="btn-primary w-full" disabled={busy || types.length === 0}>
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {busy ? "Generating and checking questions…" : "Generate Examination with AI"}
      </button>
      <p className="text-sm text-muted">
        {busy ? "This can take a few minutes for longer tests. Keep this page open." : `Each answer key is checked by a second AI pass. Up to ${LIMITS.maxQuestions} questions per test.`}
      </p>
    </form>
  );
}
