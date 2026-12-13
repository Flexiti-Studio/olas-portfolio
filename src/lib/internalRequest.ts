import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { requireAdmin } from "@/lib/adminSession";

const HEADER = "x-internal-signature";
const MAX_AGE_MS = 60 * 1000;

// The signature covers the method, path and body, so a leaked one can only repeat the same
// request for a minute. (The Telegram routes build their URLs from the Host header.)
function sign(timestamp: string, method: string, url: string, body: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) return null;
  const { pathname, search } = new URL(url);
  const bodyHash = createHash("sha256").update(body).digest("hex");
  return createHmac("sha256", secret)
    .update(`internal:${timestamp}:${method.toUpperCase()}:${pathname}${search}:${bodyHash}`)
    .digest();
}

/** fetch() for server code that calls one of this app's own guarded API routes. */
export function internalFetch(url: string, init: RequestInit & { body?: string } = {}) {
  const timestamp = String(Date.now());
  const signature = sign(timestamp, init.method ?? "GET", url, init.body ?? "");
  const headers = new Headers(init.headers);
  if (signature) headers.set(HEADER, `${timestamp}.${signature.toString("hex")}`);
  return fetch(url, { ...init, headers });
}

async function isInternalRequest(req: Request) {
  const [timestamp, signature] = (req.headers.get(HEADER) ?? "").split(".");
  if (!/^\d+$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(signature ?? "")) return false;
  if (Math.abs(Date.now() - Number(timestamp)) > MAX_AGE_MS) return false;
  const expected = sign(timestamp, req.method, req.url, await req.clone().text());
  return expected !== null && timingSafeEqual(Buffer.from(signature, "hex"), expected);
}

/** Like requireAdmin, but also lets through calls made with internalFetch (Telegram bot, digest email). */
export async function requireAdminOrInternal(req: Request) {
  return (await isInternalRequest(req)) ? null : requireAdmin();
}
