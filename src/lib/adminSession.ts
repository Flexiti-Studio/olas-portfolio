import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_LOGIN_HEADER } from "@/lib/adminUnlockPrompt";

export const ADMIN_SESSION_COOKIE = "admin_session";
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days, in seconds

function getConfig() {
  const passcode = process.env.ADMIN_PASSCODE;
  const secret = process.env.ADMIN_SESSION_SECRET;
  return passcode && secret ? { passcode, secret } : null;
}

export function isAdminSessionConfigured() {
  return getConfig() !== null;
}

// The passcode is part of the key, so changing it signs every browser out.
function sign(value: string, config: { passcode: string; secret: string }) {
  return createHmac("sha256", `${config.secret}:${config.passcode}`).update(value).digest();
}

export function verifyPasscode(input: string) {
  const config = getConfig();
  if (!config) return false;
  return timingSafeEqual(sign(`code:${input}`, config), sign(`code:${config.passcode}`, config));
}

export function createAdminSessionToken() {
  const config = getConfig();
  if (!config) throw new Error("Admin session is not configured");
  const expires = String(Date.now() + ADMIN_SESSION_MAX_AGE * 1000);
  return `${expires}.${sign(`session:${expires}`, config).toString("hex")}`;
}

export function isValidAdminSessionToken(token: string | undefined) {
  const config = getConfig();
  if (!config || !token) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !/^\d+$/.test(expires) || !/^[0-9a-f]{64}$/.test(signature ?? "")) return false;
  if (Number(expires) < Date.now()) return false;
  return timingSafeEqual(Buffer.from(signature, "hex"), sign(`session:${expires}`, config));
}

/** Returns a 401 response to send back, or null when the request has a valid admin session. */
export async function requireAdmin() {
  const store = await cookies();
  if (isValidAdminSessionToken(store.get(ADMIN_SESSION_COOKIE)?.value)) return null;
  return NextResponse.json(
    { error: "Admin login required" },
    { status: 401, headers: { [ADMIN_LOGIN_HEADER]: "required" } }
  );
}
