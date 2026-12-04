import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md p-8 text-center">
      <h1 className="h1">Not found</h1>
      <Link href="/" className="btn-primary mt-5">Back to dashboard</Link>
    </main>
  );
}
