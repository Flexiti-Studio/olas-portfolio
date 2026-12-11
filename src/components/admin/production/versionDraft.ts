"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, type StageVersion } from "@/lib/production/client";
import { errMessage } from "@/lib/production/paths";

/**
 * Editors register a flush function here so the workspace can save every
 * pending edit before it downloads the zip.
 */
export const FlushRegistry = createContext<(fn: () => Promise<void>) => () => void>(() => () => {});

export type SaveState = "idle" | "saving" | "saved";

/**
 * Local draft of one version's `data`, saved field by field after a short pause.
 * The server merges the fields, so two editors never overwrite each other.
 */
export function useVersionDraft<T extends Record<string, unknown>>(
  contentId: string,
  version: StageVersion,
  onSaved: (v: StageVersion) => void
) {
  const [draft, setDraft] = useState<T>(version.data as T);
  const [state, setState] = useState<SaveState>("idle");
  const pending = useRef<Partial<T>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const register = useContext(FlushRegistry);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    const data = pending.current;
    if (!Object.keys(data).length) return;
    pending.current = {};
    setState("saving");
    try {
      const d = await api<{ version: StageVersion }>(`/api/production/${contentId}/versions/${version.id}`, {
        method: "PATCH",
        json: { data },
      });
      onSaved(d.version);
      setState("saved");
    } catch (e) {
      pending.current = { ...data, ...pending.current };
      setState("idle");
      toast.error(`Not saved: ${errMessage(e)}`);
    }
  }, [contentId, version.id, onSaved]);

  const set = useCallback(
    (patch: Partial<T>) => {
      setDraft((d) => ({ ...d, ...patch }));
      Object.assign(pending.current, patch);
      setState("idle");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 800);
    },
    [flush]
  );

  useEffect(() => register(flush), [register, flush]);
  useEffect(() => () => void flush(), [flush]);

  return { draft, set, state, flush };
}
