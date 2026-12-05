import { Nav } from "@/components/Nav";
import { requireStudent } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const student = await requireStudent();
  return (
    <>
      <Nav name={student.name} />
      <div className="lg:pl-56">
        <main className="mx-auto max-w-4xl space-y-5 px-3 py-5 sm:px-5 sm:py-7">{children}</main>
      </div>
    </>
  );
}
