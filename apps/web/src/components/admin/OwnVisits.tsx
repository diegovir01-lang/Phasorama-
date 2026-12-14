"use client";

import { useEffect, useSyncExternalStore } from "react";

/** Umami's own switch: its tracker sends nothing while this key is set in the browser's localStorage. */
const UMAMI_OFF = "umami.disabled";
/** Remembers that the owner has seen the switch, so turning counting back on sticks. */
const SEEN = "phasorama.admin.own-visits";
const CHANGED = "phasorama:own-visits";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}
const read = (): "off" | "on" | "unknown" => {
  try {
    return localStorage.getItem(UMAMI_OFF) !== null ? "off" : "on";
  } catch {
    return "unknown";
  }
};
function write(off: boolean) {
  if (off) localStorage.setItem(UMAMI_OFF, "1");
  else localStorage.removeItem(UMAMI_OFF);
  window.dispatchEvent(new Event(CHANGED));
}

/**
 * Keeps the owner's own visits out of the numbers (ADR-026). The first time the panel opens in a browser it
 * turns Umami off there; the owner can turn it back on. It applies to this browser only, on the whole site.
 */
export function OwnVisits() {
  const state = useSyncExternalStore(subscribe, read, () => "unknown" as const);

  useEffect(() => {
    try {
      if (!localStorage.getItem(SEEN)) {
        localStorage.setItem(SEEN, "1");
        write(true);
      }
    } catch {
      // Storage blocked: nothing to switch.
    }
  }, []);

  if (state === "unknown") return null;
  const off = state === "off";
  return (
    <p className="mt-3 text-sm text-muted" role="status">
      {off ? "Tus visitas desde este navegador no se cuentan en las métricas." : "Tus visitas desde este navegador sí se cuentan en las métricas."}{" "}
      <button type="button" onClick={() => write(!off)} className="font-bold text-primary underline underline-offset-2">
        {off ? "Contarlas" : "Dejar de contarlas"}
      </button>
    </p>
  );
}
