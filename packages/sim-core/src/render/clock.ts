import { frameTime } from "../config";
import type { ClockReading, Run, View } from "../contract";
import { formatFixed } from "./format";

/** A clock reading as one line: "t = 2.40 s", "n = 16". */
export function formatClock(reading: ClockReading): string {
  return `${reading.symbol} = ${reading.value}${reading.unit ? ` ${reading.unit}` : ""}`;
}

/** The name of a time axis from the clock: "t (s)", "t (years)", or the bare symbol for a dimensionless time. */
export function clockAxisLabel(reading: ClockReading): string {
  return reading.unit ? `${reading.symbol} (${reading.unit})` : reading.symbol;
}

/** The clock of a simulation whose frames step through time: t = frameTime(config, k), with `digits` decimals. */
export function timeClock<P, S>(digits: number, unit?: string) {
  return (run: Run<P, S>, k: number, view: Pick<View, "number" | "text">): ClockReading => ({
    symbol: "t",
    value: formatFixed(frameTime(run.config, k), digits, view.number.decimal),
    ...(unit ? { unit } : {}),
  });
}
