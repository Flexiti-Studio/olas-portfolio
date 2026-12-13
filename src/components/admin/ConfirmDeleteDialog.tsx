"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  title: ReactNode;
  description: ReactNode;
  confirmLabel: string;
  successMessage: string;
  /** Throws to report a failure; the dialog stays open so it can be tried again. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/**
 * Rendered on <body> so animated or clipped parents can't hide it, and shown without a fade.
 * Not a native <dialog>: its top layer would cover the passcode prompt if the login has expired.
 */
export default function ConfirmDeleteDialog({ title, description, confirmLabel, successMessage, onConfirm, onClose }: Props) {
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleting, onClose]);

  const remove = async () => {
    setDeleting(true);
    try {
      await onConfirm();
      toast.success(successMessage);
      onClose();
    } catch (error) {
      toast.error((error instanceof Error && error.message) || "Could not delete it. Please try again.");
      setDeleting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={(e) => e.target === e.currentTarget && !deleting && onClose()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        aria-describedby="confirm-delete-text"
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-red-400">
          <Trash2 className="h-5 w-5" />
        </span>
        <h2 id="confirm-delete-title" className="mt-3 text-lg font-semibold text-white break-words">
          {title}
        </h2>
        <p id="confirm-delete-text" className="mt-1 text-sm text-zinc-400">
          {description}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border border-zinc-800 px-4 py-2 text-sm text-zinc-300 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={deleting}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />} {deleting ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
