import Link from "next/link";

export const formatDuration = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  return m ? `${m}m ${seconds % 60}s` : `${seconds}s`;
};

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso));

export const formatMarks = (n: number) => String(Math.round(Number(n) * 100) / 100);

export function Empty({ text, href, action }: { text: string; href?: string; action?: string }) {
  return (
    <div className="card text-center text-muted">
      <p>{text}</p>
      {href && <Link href={href} className="btn-ghost mt-3">{action}</Link>}
    </div>
  );
}

export function Stat({ label, value, tone = "" }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-lg border border-line bg-raised p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-xl font-bold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}
