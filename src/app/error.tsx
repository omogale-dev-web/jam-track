"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md p-8 text-center">
      <h1 className="h1">Something went wrong</h1>
      <p className="mt-2 text-muted">The page could not be loaded. Your saved answers are safe.</p>
      <button className="btn-primary mt-5" onClick={reset}>Try again</button>
    </main>
  );
}
