"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, LayoutDashboard, LogOut, Sparkles, TrendingUp, Users } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/generate", label: "Generate", icon: Sparkles },
  { href: "/tests", label: "Tests", icon: ClipboardList },
  { href: "/results", label: "Results", icon: TrendingUp },
  { href: "/compare", label: "Compare", icon: Users },
];

export function Nav({ name }: { name: string }) {
  const path = usePathname();
  const router = useRouter();
  async function signOut() {
    if (!window.confirm("Sign out of this device? You will need your access code to return.")) return;
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-ink/95 backdrop-blur">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 px-3 sm:px-5">
        <Link href="/" className="py-3 text-base font-extrabold tracking-wide">
          JAM <span className="text-accent">TRACK</span>
        </Link>
        <div className="ml-auto flex items-center gap-2 text-sm text-muted sm:order-3">
          <span>{name}</span>
          <button onClick={signOut} aria-label="Sign out" className="grid size-11 place-items-center rounded-lg hover:bg-raised">
            <LogOut className="size-4" />
          </button>
        </div>
        <nav className="grid w-full grid-cols-5 sm:flex sm:w-auto sm:gap-1">
          {ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 border-b-2 text-xs font-medium sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${active ? "border-accent text-text" : "border-transparent text-muted hover:text-text"}`}>
                <Icon className={`size-4 ${active ? "nudge" : ""}`} />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
