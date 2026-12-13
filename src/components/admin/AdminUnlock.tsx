"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { loginAdmin } from "@/lib/adminLogin";

/** Inline passcode prompt for when the server says the admin session is missing or expired. */
export default function AdminUnlock({ message, onUnlocked }: { message: string; onUnlocked: () => void }) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [unlocking, setUnlocking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlocking(true);
    const loginError = await loginAdmin(passcode);
    setUnlocking(false);
    setPasscode("");
    setError(loginError ?? "");
    if (!loginError) onUnlocked();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30"
    >
      <label htmlFor="admin-unlock-passcode" className="flex-1 flex items-center gap-2 text-xs sm:text-sm text-amber-200">
        <Lock size={14} className="shrink-0" />
        <span role={error ? "alert" : undefined}>{error || message}</span>
      </label>
      <input
        id="admin-unlock-passcode"
        type="password"
        autoComplete="current-password"
        value={passcode}
        onChange={(e) => setPasscode(e.target.value)}
        placeholder="Passcode"
        className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
      />
      <button
        type="submit"
        disabled={unlocking || !passcode}
        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 text-xs sm:text-sm font-semibold transition-colors"
      >
        {unlocking ? "Checking..." : "Unlock"}
      </button>
    </form>
  );
}
