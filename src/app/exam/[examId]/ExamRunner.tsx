"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Flag, LayoutGrid, X } from "lucide-react";
import { MathText } from "@/components/MathText";
import { formatMarks } from "@/components/ui";
import { isAnswered, NAT_PATTERN } from "@/lib/grading";
import { OPTION_KEYS, SECTION_OF, SECTION_TITLE, type Answer, type OptionKey, type PublicQuestion, type ResponseRow } from "@/lib/types";

interface Entry { answer: Answer | null; marked: boolean }
type Entries = Record<string, Entry>;

interface Props {
  title: string;
  attemptId: string;
  questions: PublicQuestion[];
  saved: Pick<ResponseRow, "question_id" | "answer" | "marked">[];
  remainingMs: number;
}

/** Warnings allowed before the exam is submitted on the next time the student leaves. */
const LEAVE_LIMIT = 3;

const BLANK: Entry = { answer: null, marked: false };

export function ExamRunner({ title, attemptId, questions, saved, remainingMs }: Props) {
  const router = useRouter();
  const storageKey = `jamtrack:unsent:${attemptId}`;
  const [entries, setEntries] = useState<Entries>(() =>
    Object.fromEntries(saved.map((r) => [r.question_id, { answer: r.answer, marked: r.marked }])),
  );
  const [natDrafts, setNatDrafts] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [visited, setVisited] = useState<Set<string>>(() => new Set([questions[0].id, ...saved.map((r) => r.question_id)]));
  const [left, setLeft] = useState(remainingMs);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "offline">("saved");
  const [panel, setPanel] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState(0); // number of the warning on screen; 0 = none
  const [forced, setForced] = useState(false);
  const away = useRef(false);

  const unsent = useRef(new Map<string, Entry>());
  const flushing = useRef<Promise<boolean> | null>(null);
  const deadline = useRef(0);
  const finished = useRef(false);

  const persist = useCallback(() => {
    try {
      if (unsent.current.size) localStorage.setItem(storageKey, JSON.stringify([...unsent.current]));
      else localStorage.removeItem(storageKey);
    } catch {}
  }, [storageKey]);

  const submit = useCallback(async (timeUp: boolean) => {
    if (finished.current) return;
    finished.current = true;
    setSubmitting(true);
    setConfirming(false);
    setError("");
    const sent = await flushRef.current();
    if (!sent && !timeUp) {
      finished.current = false;
      setSubmitting(false);
      setError("Some answers have not reached the server. Check your connection and submit again.");
      return;
    }
    const res = await fetch(`/api/attempts/${attemptId}/submit`, { method: "POST" }).catch(() => null);
    if (res?.ok) {
      try { localStorage.removeItem(storageKey); } catch {}
      router.replace(`/results/${attemptId}`);
      return;
    }
    if (res?.status === 401) return router.replace("/login");
    if (timeUp) {
      // The server has already enforced the deadline; keep trying to fetch the result.
      setTimeout(() => { finished.current = false; void submit(true); }, 4000);
      setError("Time is up. Waiting for the connection to show your result…");
    } else {
      finished.current = false;
      setSubmitting(false);
      setError("Could not submit. Please try again.");
    }
  }, [attemptId, router, storageKey]);

  // Sends queued answers one at a time. Newer edits replace older queued ones.
  const flush = useCallback((): Promise<boolean> => {
    // An empty run would finish before it is recorded and block every later save.
    if (!flushing.current && unsent.current.size === 0) return Promise.resolve(true);
    flushing.current ??= (async () => {
      try {
        while (unsent.current.size) {
          const [questionId, entry] = unsent.current.entries().next().value!;
          setSaveState("saving");
          const res = await fetch(`/api/attempts/${attemptId}/responses`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ questionId, answer: entry.answer, marked: entry.marked }),
            keepalive: true,
          }).catch(() => null);
          if (res?.status === 401) { router.replace("/login"); return false; }
          if (res?.status === 409) {
            unsent.current.clear();
            persist();
            setTimeout(() => void submit(true), 0);
            return true;
          }
          if (!res || res.status >= 500) { setSaveState("offline"); return false; }
          if (unsent.current.get(questionId) === entry) unsent.current.delete(questionId);
          persist();
        }
        setSaveState("saved");
        return true;
      } finally {
        flushing.current = null;
      }
    })();
    return flushing.current;
  }, [attemptId, persist, router, submit]);

  const flushRef = useRef(flush);
  useEffect(() => { flushRef.current = flush; }, [flush]);

  // Restore answers typed while offline, then keep retrying anything unsent.
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as [string, Entry][];
      if (stored.length) {
        unsent.current = new Map(stored);
        setEntries((e) => ({ ...e, ...Object.fromEntries(stored) }));
        void flushRef.current();
      }
    } catch {}
    const retry = setInterval(() => unsent.current.size && void flushRef.current(), 4000);
    const warn = (e: BeforeUnloadEvent) => unsent.current.size && e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => { clearInterval(retry); window.removeEventListener("beforeunload", warn); };
  }, [storageKey]);

  useEffect(() => {
    deadline.current = Date.now() + remainingMs;
    const tick = () => {
      const ms = Math.max(0, deadline.current - Date.now());
      setLeft(ms);
      if (ms === 0) void submit(true);
    };
    tick();
    const timer = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [remainingMs, submit]);

  // Leaving the page (another app or tab) is counted. Warnings first, then the exam is submitted.
  useEffect(() => {
    const key = `jamtrack:leaves:${attemptId}`;
    const read = () => { try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; } };
    const tooMany = () => { setForced(true); setWarning(0); void submit(true); };
    if (read() > LEAVE_LIMIT) tooMany();
    const onChange = () => {
      if (finished.current) return;
      if (document.hidden) {
        if (away.current) return;
        away.current = true;
        try { localStorage.setItem(key, String(read() + 1)); } catch {}
        return;
      }
      if (!away.current) return;
      away.current = false;
      const n = read();
      if (n > LEAVE_LIMIT) tooMany(); else setWarning(n);
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [attemptId, submit]);

  const q = questions[index];
  const entry = entries[q.id] ?? BLANK;

  function update(next: Partial<Entry>) {
    const value = { ...entry, ...next };
    setEntries((e) => ({ ...e, [q.id]: value }));
    unsent.current.set(q.id, value);
    persist();
    void flush();
  }

  function choose(key: OptionKey) {
    const chosen = Array.isArray(entry.answer) ? entry.answer : [];
    if (q.type === "MCQ") return update({ answer: [key] });
    const next = chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key].sort();
    update({ answer: next.length ? next : null });
  }

  function typeNumber(raw: string) {
    const value = raw.replace(/[^0-9.\-]/g, "").slice(0, 20);
    setNatDrafts((d) => ({ ...d, [q.id]: value }));
    if (value === "") update({ answer: null });
    else if (NAT_PATTERN.test(value)) update({ answer: value });
    else if (entry.answer !== null) update({ answer: null });
  }

  function go(i: number) {
    if (i < 0 || i >= questions.length) return;
    setIndex(i);
    setVisited((v) => new Set(v).add(questions[i].id));
    setPanel(false);
    window.scrollTo({ top: 0 });
  }

  const answered = questions.filter((x) => isAnswered(entries[x.id]?.answer)).length;
  const marked = questions.filter((x) => entries[x.id]?.marked).length;
  const seconds = Math.ceil(left / 1000);
  const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
  const natValue = natDrafts[q.id] ?? (typeof entry.answer === "string" ? entry.answer : "");

  const counts = (
    <div className="grid grid-cols-3 gap-2 text-center text-xs">
      <div className="rounded-lg bg-raised p-2"><b className="block text-base text-good" data-testid="answered">{answered}</b>Answered</div>
      <div className="rounded-lg bg-raised p-2"><b className="block text-base" data-testid="unanswered">{questions.length - answered}</b>Unanswered</div>
      <div className="rounded-lg bg-raised p-2"><b className="block text-base text-review" data-testid="marked">{marked}</b>For review</div>
    </div>
  );

  const palette = (
    <div className="space-y-4">
      {counts}
      <div className="grid grid-cols-5 gap-2">
        {questions.map((x, i) => {
          const e = entries[x.id];
          const done = isAnswered(e?.answer);
          const startsSection = i === 0 || SECTION_OF[questions[i - 1].type] !== SECTION_OF[x.type];
          const style = e?.marked ? "bg-review text-ink border-review" : done ? "bg-good text-ink border-good" : visited.has(x.id) ? "border-bad/70" : "border-line";
          return (
            <Fragment key={x.id}>
            {startsSection && <p className="col-span-5 text-xs font-semibold text-muted">{SECTION_TITLE[SECTION_OF[x.type]]}</p>}
            <button onClick={() => go(i)}
              aria-label={`Question ${i + 1}, ${done ? "answered" : "unanswered"}${e?.marked ? ", marked for review" : ""}`}
              className={`relative min-h-11 rounded-lg border text-sm font-semibold ${style} ${i === index ? "ring-2 ring-accent ring-offset-2 ring-offset-panel" : ""}`}>
              {i + 1}
              {e?.marked && done && <span className="absolute top-1 right-1 size-2 rounded-full bg-good ring-1 ring-ink" />}
            </button>
            </Fragment>
          );
        })}
      </div>
      <p className="text-xs text-muted">Green: answered. Red outline: seen, not answered. Violet: marked for review (a dot means it is also answered).</p>
      <button className="btn-primary w-full" onClick={() => { setPanel(false); setConfirming(true); }} disabled={submitting}>Submit examination</button>
    </div>
  );

  return (
    <div className="min-h-dvh pb-24">
      <header className="dark-surface sticky top-0 z-20">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-3 py-2">
          <Link href="/" aria-label="Leave (the timer keeps running)" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-raised"><X className="size-5" /></Link>
          <div className="min-w-0 grow">
            <div className="truncate text-sm font-semibold">{title}</div>
            <div className={`text-xs ${saveState === "offline" ? "text-bad" : "text-muted"}`} role="status">
              {saveState === "offline" ? "Offline: answers will be sent when you reconnect" : saveState === "saving" ? "Saving…" : "All answers saved"}
            </div>
          </div>
          <div role="timer" aria-label="Time remaining"
            className={`flex shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3 py-2 font-mono text-base font-bold tabular-nums ${seconds <= 60 ? "text-bad" : seconds <= 300 ? "text-warn" : ""}`}>
            <Clock className="size-4" />{clock}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-4 px-3 py-4 lg:grid-cols-[1fr_18rem]">
        <main className="min-w-0 space-y-4">
          <div key={q.id} className="card fade space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3 text-sm">
              <h1 className="font-bold">Question {index + 1} of {questions.length}</h1>
              <span className="text-muted">{SECTION_TITLE[SECTION_OF[q.type]]} · +{formatMarks(q.marks)}{Number(q.negative_marks) > 0 ? ` / −${formatMarks(q.negative_marks)}` : " / no negative"}</span>
            </div>
            <MathText className="text-[1.02rem] leading-relaxed">{q.statement}</MathText>

            {q.options ? (
              <fieldset className="space-y-2" disabled={submitting}>
                <legend className="mb-2 text-xs text-muted">{q.type === "MCQ" ? "Choose one option" : "Choose all correct options"}</legend>
                {q.options.map((option, i) => {
                  const key = OPTION_KEYS[i];
                  const on = Array.isArray(entry.answer) && entry.answer.includes(key);
                  return (
                    <label key={`${q.id}-${key}`} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border p-3 ${on ? "border-accent bg-accent/15" : "border-line hover:bg-raised"}`}>
                      <input type={q.type === "MCQ" ? "radio" : "checkbox"} name={q.id} checked={on} onChange={() => choose(key)} className="size-5 shrink-0 accent-[var(--color-accent)]" />
                      <b>{key}.</b>
                      <MathText className="grow">{option}</MathText>
                    </label>
                  );
                })}
              </fieldset>
            ) : (
              <label className="block text-sm font-medium">Your numerical answer
                <input value={natValue} onChange={(e) => typeNumber(e.target.value)} disabled={submitting}
                  inputMode="text" autoComplete="off" placeholder="e.g. -2.50" className="field mt-1 max-w-xs font-mono" />
                {natValue !== "" && !NAT_PATTERN.test(natValue) && <span className="mt-1 block text-warn">Enter a complete decimal number.</span>}
              </label>
            )}

            <div className="flex flex-wrap gap-2 border-t border-line pt-3">
              <button className={`btn border ${entry.marked ? "border-review bg-review/20" : "border-line"}`} onClick={() => update({ marked: !entry.marked })} aria-pressed={entry.marked} disabled={submitting}>
                <Flag className="size-4" />{entry.marked ? "Marked for review" : "Mark for review"}
              </button>
              <button className="btn-ghost" disabled={submitting || (!isAnswered(entry.answer) && natValue === "")}
                onClick={() => { setNatDrafts((d) => ({ ...d, [q.id]: "" })); update({ answer: null }); }}>
                Clear response
              </button>
            </div>
          </div>
          {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        </main>
        <aside className="card hidden self-start lg:sticky lg:top-20 lg:block">{palette}</aside>
      </div>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-5xl gap-2 px-3 py-3">
          <button className="btn-ghost grow" onClick={() => go(index - 1)} disabled={index === 0}><ChevronLeft className="size-4" />Previous</button>
          <button className="btn-ghost grow lg:hidden" onClick={() => setPanel(true)}><LayoutGrid className="size-4" />{answered}/{questions.length}</button>
          {index < questions.length - 1 ? (
            <button className="btn-primary grow" onClick={() => go(index + 1)}>Next<ChevronRight className="size-4" /></button>
          ) : (
            <button className="btn-primary grow" onClick={() => setConfirming(true)} disabled={submitting}>Submit</button>
          )}
        </div>
      </footer>

      {panel && (
        <div className="fade fixed inset-0 z-30 flex items-end bg-black/60 lg:hidden" onClick={() => setPanel(false)}>
          <div role="dialog" aria-modal="true" aria-label="Question palette" className="sheet max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border-t border-line bg-panel p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Questions</h2><button className="btn-ghost" onClick={() => setPanel(false)}>Close</button></div>
            {palette}
          </div>
        </div>
      )}
      {confirming && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/60 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="card pop w-full max-w-sm space-y-4">
            <h2 id="confirm-title" className="text-lg font-bold">Submit examination?</h2>
            {counts}
            <p className="text-sm text-muted">You cannot change answers after submitting.</p>
            <div className="flex gap-2">
              <button className="btn-ghost grow" onClick={() => setConfirming(false)}>Keep working</button>
              <button className="btn-primary grow" onClick={() => void submit(false)}>Submit now</button>
            </div>
          </div>
        </div>
      )}
      {warning > 0 && !submitting && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="focus-title" className="dark-surface fade fixed inset-0 z-50 grid place-items-center p-6 text-center">
          <div className="pop max-w-sm space-y-4">
            <div className="text-5xl" aria-hidden="true">🙏</div>
            <h2 id="focus-title" className="text-2xl font-extrabold">Yaar, focus on the exam please!</h2>
            <p className="text-muted">
              You left the exam screen. That is warning {warning} of {LEAVE_LIMIT}.{" "}
              {warning >= LEAVE_LIMIT ? "Leave once more and your exam will be submitted automatically." : "Please stay on this page. Your timer is still running."}
            </p>
            <button className="btn-primary w-full" onClick={() => setWarning(0)}>Okay, back to the exam</button>
          </div>
        </div>
      )}
      {submitting && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4 text-center text-white" role="status">
          <p>{forced ? "You left the exam too many times, so it is being submitted…" : left === 0 ? "Time is up. Submitting your answers…" : "Submitting…"}{error && <span className="mt-2 block text-lime">{error}</span>}</p>
        </div>
      )}
    </div>
  );
}
