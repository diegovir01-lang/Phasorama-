/**
 * What the owner's panel shows, as pure functions over the raw data (ADR-026): the waitlist summarized by day,
 * language, profile and source, a CSV export, and Umami's answers parsed defensively (its API has changed
 * shape between versions: totals were once {value, prev} objects).
 */

export interface WaitlistEntry {
  email: string;
  locale: string;
  role: string | null;
  source: string | null;
  created_at: string;
}

export interface Count {
  key: string;
  count: number;
}

export interface WaitlistSummary {
  total: number;
  last7: number;
  last30: number;
  byDay: Count[];
  byLocale: Count[];
  byRole: Count[];
  bySource: Count[];
}

/** Bogotá is UTC−5 all year (no daylight saving), so a fixed offset gives its calendar day. */
const BOGOTA_MS = -5 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const bogotaDay = (t: number) => new Date(t + BOGOTA_MS).toISOString().slice(0, 10);
/** The instant Bogotá's day containing t began. */
export const bogotaMidnight = (t: number) => Date.parse(`${bogotaDay(t)}T00:00:00Z`) - BOGOTA_MS;

/** The last n calendar days in Bogotá, oldest first, ending today. */
export function lastDays(now: number, n: number): string[] {
  return Array.from({ length: n }, (_, i) => bogotaDay(now - (n - 1 - i) * DAY_MS));
}

function tally(values: string[]): Count[] {
  const m = new Map<string, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export function summarizeWaitlist(rows: readonly WaitlistEntry[], now: number, days = 30): WaitlistSummary {
  const times = rows.map((r) => Date.parse(r.created_at));
  const since = (n: number) => times.filter((t) => t > now - n * DAY_MS).length;
  const perDay = new Map(lastDays(now, days).map((d) => [d, 0]));
  for (const t of times) {
    const d = bogotaDay(t);
    if (perDay.has(d)) perDay.set(d, perDay.get(d)! + 1);
  }
  return {
    total: rows.length,
    last7: since(7),
    last30: since(30),
    byDay: [...perDay].map(([key, count]) => ({ key, count })),
    byLocale: tally(rows.map((r) => r.locale)),
    byRole: tally(rows.map((r) => r.role ?? "none")),
    bySource: tally(rows.map((r) => r.source ?? "direct")),
  };
}

/** One CSV cell: quoted, and defused when a spreadsheet would read it as a formula. */
function cell(value: string | null): string {
  const v = value ?? "";
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function waitlistCsv(rows: readonly WaitlistEntry[]): string {
  const head = ["email", "locale", "role", "source", "created_at"];
  const lines = rows.map((r) => [r.email, r.locale, r.role, r.source, r.created_at].map(cell).join(","));
  return [head.join(","), ...lines].join("\r\n") + "\r\n";
}

// ---------- Umami ----------

export interface Totals {
  pageviews: number;
  visitors: number;
  visits: number;
  bounces: number;
  totaltime: number;
}

export interface UmamiStats extends Totals {
  previous: Totals | null;
}

const num = (v: unknown): number => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (v && typeof v === "object" && "value" in v) return num((v as { value: unknown }).value);
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return 0;
};
const prevOf = (v: unknown): number | null =>
  v && typeof v === "object" && "prev" in v ? num((v as { prev: unknown }).prev) : null;

const KEYS = ["pageviews", "visitors", "visits", "bounces", "totaltime"] as const;

export function parseStats(json: unknown): UmamiStats {
  const o = (json ?? {}) as Record<string, unknown>;
  const totals = Object.fromEntries(KEYS.map((k) => [k, num(o[k])])) as unknown as Totals;
  let previous: Totals | null = null;
  if (o.comparison && typeof o.comparison === "object") {
    const c = o.comparison as Record<string, unknown>;
    previous = Object.fromEntries(KEYS.map((k) => [k, num(c[k])])) as unknown as Totals;
  } else if (KEYS.every((k) => prevOf(o[k]) !== null)) {
    previous = Object.fromEntries(KEYS.map((k) => [k, prevOf(o[k])!])) as unknown as Totals;
  }
  return { ...totals, previous };
}

/** Metrics and series are lists of {x, y}; anything else reads as empty. */
export function parsePoints(json: unknown): Count[] {
  if (!Array.isArray(json)) return [];
  return json
    .filter((p): p is { x: unknown; y: unknown } => !!p && typeof p === "object" && "x" in p && "y" in p)
    .map((p) => ({ key: p.x == null || p.x === "" ? "" : String(p.x), count: num(p.y) }));
}

/** Umami's daily series keyed by Bogotá day, with missing days as zero. */
export function dailySeries(json: unknown, days: readonly string[]): Count[] {
  const sessions = parsePoints((json as { sessions?: unknown } | null)?.sessions);
  const byDay = new Map<string, number>();
  for (const p of sessions) byDay.set(p.key.slice(0, 10), (byDay.get(p.key.slice(0, 10)) ?? 0) + p.count);
  return days.map((key) => ({ key, count: byDay.get(key) ?? 0 }));
}

export function activeVisitors(json: unknown): number {
  if (Array.isArray(json)) return num((json[0] as { visitors?: unknown; x?: unknown } | undefined)?.visitors ?? (json[0] as { x?: unknown } | undefined)?.x);
  const o = (json ?? {}) as Record<string, unknown>;
  return num(o.visitors ?? o.x);
}

/** Percent change, or null when there is nothing to compare with. */
export function change(now: number, before: number | undefined): number | null {
  if (before === undefined || before === 0) return null;
  return ((now - before) / before) * 100;
}
