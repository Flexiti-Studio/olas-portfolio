"use client";

import React from "react";

/**
 * Section header from the date-sectioning skill (accent dot, uppercase label,
 * count pill), in the Production hub's dark theme with an amber accent.
 */
export function DateSectionHeader({ label, count, noun = "item" }: { label: string; count: number; noun?: string }) {
  return (
    <div className="flex items-center gap-2.5 px-1 py-1">
      <div className="size-2 rounded-full bg-amber-400" />
      <h4 className="text-xs font-black uppercase tracking-wider text-zinc-200">{label}</h4>
      <span className="text-[11px] font-semibold text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-full">
        {count} {count === 1 ? noun : `${noun}s`}
      </span>
    </div>
  );
}

/** Small running-number badge used on every numbered list row and card. */
export function NumberBadge({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-md bg-zinc-800 text-[11px] font-semibold tabular-nums text-zinc-300 shrink-0 ${className}`}
    >
      {n}
    </span>
  );
}
