import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, unwrap } from "./db";
import { createToken, readToken } from "./token";
import type { Student } from "./types";

const COOKIE = "jamtrack_session";
const MAX_AGE = 60 * 60 * 24 * 365; // remembered for a year

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (at least 32 characters).");
  return s;
}

export async function startSession(studentId: string, version: number) {
  const token = createToken({ sid: studentId, ver: version, exp: Math.floor(Date.now() / 1000) + MAX_AGE }, secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export const getStudent = cache(async (): Promise<Student | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  const payload = token ? readToken(token, secret()) : null;
  if (!payload) return null;
  const row = unwrap<{ id: string; name: Student["name"]; session_version: number } | null>(
    await db().from("students").select("id,name,session_version").eq("id", payload.sid).maybeSingle(),
  );
  // Resetting an access code bumps session_version, which signs old devices out.
  return row && row.session_version === payload.ver ? { id: row.id, name: row.name } : null;
});

export async function requireStudent(): Promise<Student> {
  return (await getStudent()) ?? redirect("/login");
}
