import { describe, expect, it } from "vitest";
import { MIN_PASSWORD, passwordConfigured, passwordMatches, SESSION_MS, signSession, verifySession } from "../src/lib/admin-auth";
import { activeVisitors, bogotaDay, bogotaMidnight, change, dailySeries, lastDays, parsePoints, parseStats, summarizeWaitlist, waitlistCsv, type WaitlistEntry } from "../src/lib/admin-data";

const PW = "correct horse battery staple";
const NOW = Date.parse("2026-12-15T15:00:00Z"); // 10:00 in Bogotá

describe("panel login", () => {
  it("stays off without a long enough password", () => {
    expect(passwordConfigured(undefined)).toBe(false);
    expect(passwordConfigured("x".repeat(MIN_PASSWORD - 1))).toBe(false);
    expect(passwordConfigured("x".repeat(MIN_PASSWORD))).toBe(true);
  });

  it("matches only the exact password", () => {
    expect(passwordMatches(PW, PW)).toBe(true);
    for (const wrong of ["", PW.toUpperCase(), PW + " ", PW.slice(1)]) expect(passwordMatches(wrong, PW)).toBe(false);
  });

  it("accepts its own session until it expires, and nothing forged", () => {
    const token = signSession(PW, NOW);
    expect(verifySession(token, PW, NOW)).toBe(true);
    expect(verifySession(token, PW, NOW + SESSION_MS - 1)).toBe(true);
    expect(verifySession(token, PW, NOW + SESSION_MS)).toBe(false);
    // A new password ends every session.
    expect(verifySession(token, PW + "!", NOW)).toBe(false);
    // Moving the expiry breaks the signature; a far expiry is refused outright.
    const [exp, mac] = token.split(".");
    expect(verifySession(`${Number(exp) + 1000}.${mac}`, PW, NOW)).toBe(false);
    expect(verifySession(signSession(PW, NOW + 10 * SESSION_MS), PW, NOW)).toBe(false);
    for (const junk of [undefined, "", "abc", `${exp}.`, `${exp}.${"A".repeat(43)}`]) expect(verifySession(junk, PW, NOW)).toBe(false);
  });
});

const row = (email: string, created_at: string, extra: Partial<WaitlistEntry> = {}): WaitlistEntry => ({ email, locale: "es", role: null, source: null, created_at, ...extra });

describe("panel waitlist summary", () => {
  it("counts by Bogotá day, language, profile and source", () => {
    const rows = [
      row("a@x.co", "2026-12-15T04:59:00Z", { role: "teacher" }), // 23:59 on the 14th in Bogotá
      row("b@x.co", "2026-12-15T05:00:00Z", { role: "teacher", source: "youtube" }), // 00:00 on the 15th
      row("c@x.co", "2026-12-10T12:00:00Z", { locale: "en", source: "youtube" }),
      row("d@x.co", "2026-10-01T12:00:00Z"),
    ];
    const s = summarizeWaitlist(rows, NOW, 7);
    expect(s).toMatchObject({ total: 4, last7: 3, last30: 3 });
    expect(s.byDay).toHaveLength(7);
    expect(s.byDay.at(-1)).toEqual({ key: "2026-12-15", count: 1 });
    expect(s.byDay.at(-2)).toEqual({ key: "2026-12-14", count: 1 });
    expect(s.byDay.find((d) => d.key === "2026-12-10")).toEqual({ key: "2026-12-10", count: 1 });
    expect(s.byDay.reduce((a, d) => a + d.count, 0)).toBe(3);
    expect(s.byLocale).toEqual([{ key: "es", count: 3 }, { key: "en", count: 1 }]);
    expect(s.byRole).toEqual([{ key: "none", count: 2 }, { key: "teacher", count: 2 }]);
    expect(s.bySource).toEqual([{ key: "direct", count: 2 }, { key: "youtube", count: 2 }]);
  });

  it("knows Bogotá's calendar", () => {
    expect(bogotaDay(Date.parse("2026-12-15T04:59:59Z"))).toBe("2026-12-14");
    expect(bogotaMidnight(NOW)).toBe(Date.parse("2026-12-15T05:00:00Z"));
    expect(lastDays(NOW, 3)).toEqual(["2026-12-13", "2026-12-14", "2026-12-15"]);
  });

  it("exports CSV that a spreadsheet cannot run as a formula", () => {
    const csv = waitlistCsv([row('=HYPERLINK("x")@x.co', "2026-12-15T05:00:00Z", { source: "-1" }), row('a"b@x.co', "2026-12-15T05:00:00Z")]);
    expect(csv).toBe(
      'email,locale,role,source,created_at\r\n' +
        `"'=HYPERLINK(""x"")@x.co","es","","'-1","2026-12-15T05:00:00Z"\r\n` +
        '"a""b@x.co","es","","","2026-12-15T05:00:00Z"\r\n',
    );
  });
});

describe("panel Umami parsing", () => {
  it("reads totals as plain numbers with a comparison (Umami 3) or as {value, prev} (Umami 2)", () => {
    expect(parseStats({ pageviews: 10, visitors: 4, visits: 5, bounces: 2, totaltime: 300, comparison: { pageviews: 5, visitors: 2, visits: 3, bounces: 1, totaltime: 100 } })).toEqual({
      pageviews: 10, visitors: 4, visits: 5, bounces: 2, totaltime: 300,
      previous: { pageviews: 5, visitors: 2, visits: 3, bounces: 1, totaltime: 100 },
    });
    const old = { pageviews: { value: 10, prev: 5 }, visitors: { value: 4, prev: 2 }, visits: { value: 5, prev: 3 }, bounces: { value: 2, prev: 1 }, totaltime: { value: 300, prev: 100 } };
    expect(parseStats(old)).toEqual(parseStats({ pageviews: 10, visitors: 4, visits: 5, bounces: 2, totaltime: 300, comparison: { pageviews: 5, visitors: 2, visits: 3, bounces: 1, totaltime: 100 } }));
    expect(parseStats(null)).toEqual({ pageviews: 0, visitors: 0, visits: 0, bounces: 0, totaltime: 0, previous: null });
  });

  it("reads rankings, daily series and live visitors, and ignores junk", () => {
    expect(parsePoints([{ x: "/es", y: 3 }, { x: null, y: "2" }, "junk", { x: "a" }])).toEqual([{ key: "/es", count: 3 }, { key: "", count: 2 }]);
    expect(parsePoints({ error: "x" })).toEqual([]);
    const series = { pageviews: [], sessions: [{ x: "2026-12-14 00:00:00", y: 2 }, { x: "2026-12-15T00:00:00Z", y: 5 }] };
    expect(dailySeries(series, ["2026-12-13", "2026-12-14", "2026-12-15"])).toEqual([
      { key: "2026-12-13", count: 0 },
      { key: "2026-12-14", count: 2 },
      { key: "2026-12-15", count: 5 },
    ]);
    expect(activeVisitors({ visitors: 3 })).toBe(3);
    expect(activeVisitors([{ x: 2 }])).toBe(2);
    expect(activeVisitors(undefined)).toBe(0);
  });

  it("gives a percent change only when there is something to compare with", () => {
    expect(change(15, 10)).toBe(50);
    expect(change(5, 0)).toBeNull();
    expect(change(5, undefined)).toBeNull();
  });
});
