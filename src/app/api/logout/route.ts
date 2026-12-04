import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { endSession } from "@/lib/session";

export function POST(req: Request) {
  return handle(req, async () => {
    await endSession();
    return NextResponse.json({ ok: true });
  });
}
