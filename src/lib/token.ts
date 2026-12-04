import { createHmac, timingSafeEqual } from "node:crypto";

export interface SessionPayload {
  sid: string;
  ver: number;
  exp: number; // seconds since epoch
}

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url");

export function createToken(payload: SessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function readToken(token: string, secret: string): SessionPayload | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = Buffer.from(sign(body, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    return typeof p.sid === "string" && p.exp > Date.now() / 1000 ? p : null;
  } catch {
    return null;
  }
}
