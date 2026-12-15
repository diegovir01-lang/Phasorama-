"use client";

import { sendToLab, type LabRequest } from "@/components/sim/lab-events";

/** An experiment's "load it" button: sends its setup to the lesson's laboratory player. */
export function LabButton({ request, label }: { request: LabRequest; label: string }) {
  return (
    <button
      type="button"
      onClick={() => sendToLab(request)}
      className="mt-4 inline-flex items-center gap-2 rounded-full border border-primary px-4 py-2 text-sm font-bold text-primary hover:bg-primary hover:text-on-primary"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 fill-current">
        <path d="M4 2.5v11l9-5.5z" />
      </svg>
      {label}
    </button>
  );
}
