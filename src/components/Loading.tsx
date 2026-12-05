/** Placeholder shapes shown the moment a link is tapped. */
export default function Loading() {
  return (
    <div data-loading role="status" aria-label="Loading" className="mx-auto w-full max-w-4xl space-y-3 py-2">
      <div className="skeleton h-8 w-1/2" />
      <div className="skeleton h-24" />
      <div className="skeleton h-24" />
      <div className="skeleton h-24" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
