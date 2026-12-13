"use client";

import { useSyncExternalStore } from "react";
import AdminUnlock from "@/components/admin/AdminUnlock";
import {
  closeUnlockPrompt,
  installAdminFetch,
  isUnlockPromptOpen,
  subscribeToUnlockPrompt,
} from "@/lib/adminUnlockPrompt";

// At module level so it is in place before any page on the layout makes its first request.
installAdminFetch();

/** Mount in the layout of any page that calls admin API routes. */
export default function AdminSessionPrompt() {
  const open = useSyncExternalStore(subscribeToUnlockPrompt, isUnlockPromptOpen, () => false);
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admin login required"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4 print:hidden"
    >
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-950 p-4 shadow-2xl">
        <AdminUnlock
          message="Enter your admin passcode to continue."
          onUnlocked={() => closeUnlockPrompt(true)}
        />
        <button
          type="button"
          onClick={() => closeUnlockPrompt(false)}
          className="mt-3 w-full py-2 text-xs text-zinc-400 hover:text-white transition-colors"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
