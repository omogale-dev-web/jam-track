import { NextResponse } from "next/server";
import { body, fail, handle } from "@/lib/api";
import { normalizeCode, verifyCode } from "@/lib/code-hash";
import { db, unwrap } from "@/lib/db";
import { startSession } from "@/lib/session";

// Simple per-instance throttle. Codes have about 59 bits of entropy.
const failures = new Map<string, { count: number; reset: number }>();

export function POST(req: Request) {
  return handle(req, async () => {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const record = failures.get(ip);
    if (record && record.reset > Date.now() && record.count >= 10) {
      return fail("Too many attempts. Try again in a few minutes.", 429);
    }
    const code = String((await body(req)).code ?? "");
    if (normalizeCode(code).length === 12) {
      const students = unwrap<{ id: string; code_hash: string; session_version: number }[]>(
        await db().from("students").select("id,code_hash,session_version"),
      );
      const match = students.find((s) => verifyCode(code, s.code_hash));
      if (match) {
        failures.delete(ip);
        await startSession(match.id, match.session_version);
        return NextResponse.json({ ok: true });
      }
    }
    const fresh = !record || record.reset <= Date.now();
    failures.set(ip, { count: fresh ? 1 : record.count + 1, reset: fresh ? Date.now() + 600_000 : record.reset });
    return fail("That access code is not recognised.", 401);
  });
}
