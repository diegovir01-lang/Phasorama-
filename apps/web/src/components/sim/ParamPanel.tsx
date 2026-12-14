"use client";

import { formatFixed } from "@phasorama/sim-core";
import { useId } from "react";
import type { Control } from "@/lib/player";

const decimalsOf = (step: number) => (String(step).split(".")[1] ?? "").length;

/** Controls generated from a simulation's schema (see controlsFromSchema). Labels come from the host's messages. */
export function ParamPanel({
  controls,
  values,
  onChange,
  label,
  decimal,
}: {
  controls: Control[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  label: (key: string) => string;
  decimal: "." | ",";
}) {
  const base = useId();
  return (
    <div className="grid gap-3">
      {controls.map((c) => {
        const id = `${base}-${c.key}`;
        if (c.kind === "range") {
          const v = values[c.key] as number;
          const text = formatFixed(v, decimalsOf(c.step), decimal);
          return (
            <div key={c.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
              <label htmlFor={id} className="text-sm text-ink">
                {label(c.key)}
              </label>
              <input
                id={id}
                type="range"
                min={c.min}
                max={c.max}
                step={c.step}
                value={v}
                aria-valuetext={text}
                onChange={(e) => onChange(c.key, Number(e.currentTarget.value))}
                className="h-6 w-full accent-primary"
              />
              <output htmlFor={id} className="min-w-[3.5rem] text-right font-mono text-sm text-ink tabular-nums">
                {text}
              </output>
            </div>
          );
        }
        if (c.kind === "toggle") {
          return (
            <label key={c.key} className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={Boolean(values[c.key])} onChange={(e) => onChange(c.key, e.currentTarget.checked)} className="accent-primary" />
              {label(c.key)}
            </label>
          );
        }
        return (
          <div key={c.key} className="flex items-center gap-3">
            <label htmlFor={id} className="text-sm text-ink">
              {label(c.key)}
            </label>
            <select
              id={id}
              value={String(values[c.key])}
              onChange={(e) => onChange(c.key, e.currentTarget.value)}
              className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
            >
              {c.options.map((o) => (
                <option key={o} value={o}>
                  {label(`${c.key}.${o}`)}
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}
