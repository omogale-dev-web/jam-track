"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { MIXED_TOPIC, SYLLABUS } from "@/lib/types";

const SECTIONS = Object.entries(SYLLABUS) as [string, readonly string[]][];

/** A syllabus picker: the browser's own dropdown cannot be styled on phones. */
export function TopicPicker({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    dialog.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const close = () => dialog.current?.close();
  const section = SECTIONS.find(([name, topics]) => name === value || topics.includes(value));
  const wholeSection = section?.[0] === value;

  const option = (id: string, label: string) => {
    const selected = id === value;
    return (
      <button key={id} type="button" aria-pressed={selected} onClick={() => { onChange(id); close(); }}
        className={`flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left text-[0.95rem] leading-snug ${selected ? "bg-accent/15 font-semibold" : "hover:bg-raised"}`}>
        <span className="grow">{label}</span>
        <Check className={`size-5 shrink-0 text-accent ${selected ? "" : "invisible"}`} />
      </button>
    );
  };

  return (
    <div>
      <div id="topic-label" className="text-sm font-medium">Topic</div>
      <button type="button" disabled={disabled} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-describedby="topic-label"
        className="field mt-1 flex items-center gap-3 py-2 text-left disabled:opacity-50">
        <span className="grow leading-snug">
          <span className="block">{value}</span>
          {section && <span className="block text-xs text-muted">{wholeSection ? "Whole section" : section[0]}</span>}
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted" />
      </button>

      {open && (
        <dialog ref={dialog} aria-label="Choose a topic" onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && close()}
          className="sheet m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-line bg-panel p-0 text-text backdrop:bg-black/70 sm:m-auto sm:max-w-lg sm:rounded-2xl">
          <div className="flex max-h-[85dvh] flex-col">
            <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-4">
              <h2 className="font-semibold">Choose a topic</h2>
              <button type="button" onClick={close} aria-label="Close" className="grid size-11 place-items-center rounded-lg hover:bg-raised">
                <X className="size-5" />
              </button>
            </div>
            <div className="space-y-5 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="overflow-hidden rounded-xl border border-line">{option(MIXED_TOPIC, MIXED_TOPIC)}</div>
              {SECTIONS.map(([name, topics], i) => (
                <section key={name}>
                  <h3 className="mb-2 px-1">
                    <span className="block text-xs font-semibold tracking-wider text-accent uppercase">Section {i + 1}</span>
                    <span className="block text-sm font-semibold">{name}</span>
                  </h3>
                  <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                    {option(name, "Whole section")}
                    {topics.map((t) => option(t, t))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
