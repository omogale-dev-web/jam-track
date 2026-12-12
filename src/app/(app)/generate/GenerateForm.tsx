"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { DIFFICULTIES, LIMITS, MIXED_TOPIC, QUESTION_TYPES, type QuestionType } from "@/lib/types";
import { TopicPicker } from "./TopicPicker";

const KEY = "jt-generating";
const GIVE_UP_MS = 6 * 60_000; // the server stops at 5 minutes

const TYPE_HELP: Record<QuestionType, string> = { MCQ: "one correct", MSQ: "one or more", NAT: "numerical" };

export function GenerateForm() {
  const router = useRouter();
  const [topic, setTopic] = useState<string>(MIXED_TOPIC);
  const [types, setTypes] = useState<QuestionType[]>(["MCQ", "MSQ", "NAT"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const started = useRef(0); // also kept here, in case another tab clears the stored copy

  // A phone can pause or reload this page while the server is still working. The test is saved
  // on the server either way, so ask for it instead of making the student start again.
  const check = useCallback(async () => {
    let startedAt = started.current;
    try { startedAt = Number(localStorage.getItem(KEY)) || startedAt; } catch {}
    if (!startedAt) return setWaiting(false);
    const res = await fetch(`/api/exams?since=${encodeURIComponent(new Date(startedAt - 30_000).toISOString())}`).catch(() => null);
    if (res?.status === 401) return router.replace("/login");
    const data = await res?.json().catch(() => ({}));
    if (data?.examId) {
      try { localStorage.removeItem(KEY); } catch {}
      router.push(`/tests?created=${data.examId}`);
    } else if (Date.now() - startedAt > GIVE_UP_MS) {
      try { localStorage.removeItem(KEY); } catch {}
      setWaiting(false);
      setBusy(false);
      return setError("That test did not finish. Please try again, maybe with fewer questions.");
    }
  }, [router]);

  useEffect(() => {
    let on = false;
    try { on = Boolean(localStorage.getItem(KEY)); } catch {}
    if (on) { setWaiting(true); void check(); } // eslint-disable-line react-hooks/set-state-in-effect
  }, [check]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void check(), 5000);
    const onShow = () => !document.hidden && void check();
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onShow); };
  }, [waiting, check]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    started.current = Date.now();
    try { localStorage.setItem(KEY, String(started.current)); } catch {}
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(form), types }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) return router.replace("/login");
      // Already running on the server: wait for it rather than starting another.
      if (res.status === 409) return setWaiting(true);
      if (!res.ok) throw new Error(data.error || "Generation did not finish. Check the Tests page before trying again.");
      try { localStorage.removeItem(KEY); } catch {}
      // The test waits in Available. Nobody is forced into it.
      router.push(`/tests?created=${data.examId}`);
    } catch (err) {
      // A dropped connection does not stop the server: keep waiting for the test to appear.
      if (err instanceof TypeError) return setWaiting(true);
      try { localStorage.removeItem(KEY); } catch {}
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (waiting) {
    return (
      <div role="status" className="card space-y-3 text-center">
        <LoaderCircle className="mx-auto size-8 animate-spin text-accent" />
        <h2 className="text-lg font-bold">Your test is still being made</h2>
        <p className="text-sm text-muted">You can switch apps or leave this page. When it is ready, it appears in Tests under Available, and this page opens it for you if you are still here.</p>
        <Link href="/tests" className="btn-ghost">Go to Tests</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <input type="hidden" name="topic" value={topic} />
        <TopicPicker value={topic} onChange={setTopic} disabled={busy} />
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
        <p className="-mt-2 text-xs text-muted">Like the real paper: Section A MCQ, B MSQ, C NAT, split about 3 : 1 : 2, with 1-mark questions first. MCQ −⅓ / −⅔, no negative marking in MSQ and NAT.</p>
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
