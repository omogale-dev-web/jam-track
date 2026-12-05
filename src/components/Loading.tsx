import { LoaderCircle } from "lucide-react";

/** Shown the moment a link is tapped, while the server prepares the page. */
export default function Loading() {
  return (
    <div data-loading role="status" className="flex items-center justify-center gap-2 py-16 text-muted">
      <LoaderCircle className="size-5 animate-spin" />
      Loading…
    </div>
  );
}
