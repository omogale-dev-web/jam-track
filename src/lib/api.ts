import "server-only";
import { NextResponse } from "next/server";
import { getStudent } from "./session";
import type { Student } from "./types";

export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export const isUuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/** Blocks cross-site requests (in addition to the SameSite cookie). */
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return !origin || new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function handle(req: Request, run: () => Promise<Response>): Promise<Response> {
  if (!sameOrigin(req)) return fail("Request blocked.", 403);
  try {
    return await run();
  } catch (e) {
    console.error(e);
    return fail("Something went wrong on the server. Please try again.", 500);
  }
}

export function withStudent(req: Request, run: (student: Student) => Promise<Response>) {
  return handle(req, async () => {
    const student = await getStudent();
    return student ? run(student) : fail("Please sign in again.", 401);
  });
}

export const body = async (req: Request): Promise<Record<string, unknown>> =>
  (await req.json().catch(() => null)) ?? {};
