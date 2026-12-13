/**
 * Browser side of requireAdmin(). When one of our API routes answers "admin login required", the
 * request waits while AdminSessionPrompt asks for the passcode, then is sent again, so pages need no
 * 401 handling of their own and typed-in work is not lost.
 */
export const ADMIN_LOGIN_HEADER = "x-admin-login";

let waiting: { promise: Promise<boolean>; resolve: (unlocked: boolean) => void } | null = null;
let dismissed = false;
const listeners = new Set<() => void>();

export function subscribeToUnlockPrompt(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const isUnlockPromptOpen = () => waiting !== null;

export function closeUnlockPrompt(unlocked: boolean) {
  dismissed = !unlocked;
  waiting?.resolve(unlocked);
  waiting = null;
  listeners.forEach((listener) => listener());
}

function askForUnlock() {
  if (!waiting) {
    let resolve: (unlocked: boolean) => void = () => {};
    const promise = new Promise<boolean>((r) => {
      resolve = r;
    });
    waiting = { promise, resolve };
    listeners.forEach((listener) => listener());
  }
  return waiting.promise;
}

declare global {
  interface Window {
    __adminFetchInstalled?: boolean;
  }
}

export function installAdminFetch() {
  if (typeof window === "undefined" || window.__adminFetchInstalled) return;
  window.__adminFetchInstalled = true;
  const originalFetch = window.fetch;

  window.fetch = async (input, init) => {
    const res = await originalFetch(input, init);
    // A Request object's body can only be sent once, so those are not retried.
    if (res.status !== 401 || !res.headers.has(ADMIN_LOGIN_HEADER) || input instanceof Request) return res;
    // After "Not now", background loads and polling stay quiet; saving or uploading asks again.
    if (dismissed && (init?.method ?? "GET").toUpperCase() === "GET") return res;
    return (await askForUnlock()) ? originalFetch(input, init) : res;
  };
}
