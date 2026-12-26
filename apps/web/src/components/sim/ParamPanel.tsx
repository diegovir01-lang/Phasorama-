"use client";

import { formatFixed } from "@phasorama/sim-core";
import { useId } from "react";
import type { Control } from "@/lib/player";

const decimalsOf = (step: number) => (String(step).split(".")[1] ?? "").length;

/** "170°" sticks to its number; other units are separated by a space. */
const withUnit = (text: string, unit?: string) => (unit === undefined ? text : unit === "°" ? `${text}°` : `${text} ${unit}`);

/**
 * Controls generated from a simulation's schema (see controlsFromSchema) or its initial-state controls. Labels
 * come from the host's messages; units come from the simulation. A menu's options are labeled by
 * `optionLabel(key, option)`, kept apart from `label(key)` so the menu's name and its options never share a key.
 */
export function ParamPanel({
  controls,
  values,
  onChange,
  label,
  optionLabel = (key, option) => label(`${key}.${option}`),
  decimal,
  className = "grid grid-cols-[minmax(0,1fr)] gap-3",
}: {
  controls: Control[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  label: (key: string) => string;
  optionLabel?: (key: string, option: string) => string;
  decimal: "." | ",";
  className?: string;
}) {
  const base = useId();
  return (
    <div className={className}>
      {controls.map((c) => {
        const id = `${base}-${c.key}`;
        if (c.kind === "range") {
          const v = values[c.key] as number;
          const text = withUnit(formatFixed(v, decimalsOf(c.step), decimal), c.unit);
          return (
            <div key={c.key} className="grid grid-cols-[1fr_auto] items-baseline gap-x-3">
              <label htmlFor={id} className="text-sm text-ink">
                {label(c.key)}
              </label>
              <output htmlFor={id} className="text-right font-mono text-sm text-ink tabular-nums">
                {text}
              </output>
              <input
                id={id}
                type="range"
                min={c.min}
                max={c.max}
                step={c.step}
                value={v}
                aria-valuetext={text}
                onChange={(e) => onChange(c.key, Number(e.currentTarget.value))}
                className="col-span-2 h-6 w-full accent-primary"
              />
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
          <div key={c.key} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <label htmlFor={id} className="text-sm text-ink">
              {label(c.key)}
            </label>
            <select
              id={id}
              value={String(values[c.key])}
              onChange={(e) => onChange(c.key, e.currentTarget.value)}
              className="max-w-full min-w-0 rounded-md border border-border bg-surface px-2 py-1 text-sm"
            >
              {c.options.map((o) => (
                <option key={o} value={o}>
                  {optionLabel(c.key, o)}
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}
