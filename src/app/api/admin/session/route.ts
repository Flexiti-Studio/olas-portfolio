import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  createAdminSessionToken,
  isAdminSessionConfigured,
  verifyPasscode,
} from "@/lib/adminSession";

const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;

// Per server instance only: this slows guessing down, a long passcode is the real protection.
const failures = new Map<string, { count: number; resetAt: number }>();

export async function POST(req: NextRequest) {
  if (!isAdminSessionConfigured()) {
    return NextResponse.json(
      { error: "Admin login is not set up: add ADMIN_PASSCODE and ADMIN_SESSION_SECRET on the server." },
      { status: 503 }
    );
  }

  const now = Date.now();
  for (const [key, entry] of failures) {
    if (entry.resetAt < now) failures.delete(key);
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const entry = failures.get(ip) ?? { count: 0, resetAt: now + WINDOW_MS };
  if (entry.count >= MAX_FAILURES) {
    return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
  }

  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  if (typeof body?.code !== "string" || !verifyPasscode(body.code)) {
    failures.set(ip, { ...entry, count: entry.count + 1 });
    return NextResponse.json({ error: "Incorrect code. Please try again." }, { status: 401 });
  }

  failures.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, createAdminSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_SESSION_COOKIE);
  return res;
}
