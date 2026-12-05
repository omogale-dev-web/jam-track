import Link from "next/link";
import { ArrowRight, CircleCheck, ClipboardList, Sparkles, TrendingUp, Users } from "lucide-react";
import { InstallCard } from "@/components/InstallCard";
import { overview } from "@/lib/data";
import { requireStudent } from "@/lib/session";

export default async function Dashboard() {
  const student = await requireStudent();
  const { available, completed } = await overview(student.id);
  const running = available.filter((r) => r.attempt);
  const tiles = [
    { href: "/tests", title: "Available Tests", detail: `${available.length} ready to take`, icon: ClipboardList },
    { href: "/tests?tab=completed", title: "Completed Tests", detail: `${completed.length} submitted`, icon: CircleCheck },
    { href: "/results", title: "My Results", detail: "Scores, strengths and weaknesses", icon: TrendingUp },
    { href: "/compare", title: "Performance Comparison", detail: "Compare submitted results", icon: Users },
  ];
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
        Welcome, <span className="block text-5xl text-[#5f9e0e] sm:text-7xl">{student.name}</span>
      </h1>
      {running.map(({ exam }) => (
        <Link key={exam.id} href={`/exam/${exam.id}`} className="card flex items-center justify-between gap-3 border-warn/60">
          <span><span className="block text-sm font-semibold text-warn">Examination in progress: the timer is running</span>{exam.title}</span>
          <ArrowRight className="size-5 shrink-0" />
        </Link>
      ))}
      <Link href="/generate" className="dark-surface card lift flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-lime text-night"><Sparkles className="size-6" /></span>
        <span className="grow">
          <span className="block text-lg font-bold">Generate Exam with AI</span>
          <span className="text-sm text-muted">Pick a topic, difficulty and duration</span>
        </span>
        <ArrowRight className="size-5 shrink-0 text-accent" />
      </Link>
      <div className="stagger grid grid-cols-2 gap-3">
        {tiles.map(({ href, title, detail, icon: Icon }) => (
          <Link key={title} href={href} className="card lift">
            <Icon className="size-8 text-[#5f9e0e]" />
            <div className="mt-2 font-semibold">{title}</div>
            <div className="text-sm text-muted">{detail}</div>
          </Link>
        ))}
      </div>
      <InstallCard />
    </>
  );
}
