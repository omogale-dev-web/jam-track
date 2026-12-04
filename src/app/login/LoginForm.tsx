"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = new FormData(e.currentTarget).get("code");
    setBusy(true);
    setError("");
    const res = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => null);
    if (res?.ok) {
      router.replace("/");
      router.refresh();
      return;
    }
    setError((await res?.json().catch(() => null))?.error ?? "Could not reach the server.");
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="card mt-6 space-y-3 text-left">
      <label className="block text-sm font-medium">Your access code
        <input name="code" required autoComplete="off" autoCapitalize="characters" spellCheck={false}
          placeholder="XXXX-XXXX-XXXX" className="field mt-1 text-center font-mono tracking-widest uppercase" />
      </label>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}><KeyRound className="size-4" />{busy ? "Checking…" : "Enter"}</button>
    </form>
  );
}
