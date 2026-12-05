"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, Infinity as Logo, LayoutDashboard, LogOut, Sparkles, TrendingUp, Users } from "lucide-react";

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
    // A black bar on phones, a black side panel on wide screens.
    <header className="dark-surface sticky top-0 z-20 lg:fixed lg:inset-y-0 lg:left-0 lg:w-56">
      <div className="flex flex-wrap items-center gap-x-4 px-3 lg:h-full lg:flex-col lg:flex-nowrap lg:items-stretch lg:overflow-y-auto lg:py-6">
        <Link href="/" className="flex items-center gap-2 py-3 text-base font-extrabold tracking-wide lg:mb-6 lg:flex-col lg:text-xl">
          <Logo aria-hidden="true" className="size-6 text-accent lg:size-14" />
          JAM TRACK
        </Link>
        <div className="ml-auto flex items-center gap-2 text-sm text-muted lg:order-3 lg:mt-auto lg:ml-0">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-lime font-bold text-night">{name[0]}</span>
          <span className="lg:grow">{name}</span>
          <button onClick={signOut} aria-label="Sign out" className="grid size-11 place-items-center rounded-lg hover:bg-raised">
            <LogOut className="size-4" />
          </button>
        </div>
        <nav className="grid w-full grid-cols-5 gap-1 pb-2 lg:flex lg:flex-col lg:pb-0">
          {ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border text-xs font-medium transition-colors lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-sm ${active ? "border-line bg-raised text-text" : "border-transparent text-muted hover:text-text"}`}>
                <Icon className={`size-4 lg:size-5 ${active ? "nudge text-accent" : ""}`} />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
