import { redirect } from "next/navigation";
import { getStudent } from "@/lib/session";
import { InstallCard } from "@/components/InstallCard";
import { LoginForm } from "./LoginForm";

export default async function Login() {
  if (await getStudent()) redirect("/");
  return (
    <main className="stagger mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 text-center">
      <h1 className="text-3xl font-extrabold tracking-wide">JAM <span className="text-accent">TRACK</span></h1>
      <p className="mt-1 text-muted">IIT JAM Mathematics examinations</p>
      <LoginForm />
      <InstallCard />
      <p className="mt-3 text-xs text-muted">This device will remember you.</p>
    </main>
  );
}
