/**
 * Umami Cloud analytics (ADR-018): cookieless page views and a few events. Only production builds report, and
 * only from the live domain, so previews and local runs send nothing. Event data never holds personal data.
 */
export const ANALYTICS_SCRIPT = "https://cloud.umami.is/script.js";
export const ANALYTICS_DOMAIN = "www.phasorama.site";

/** The website ID to report to, or null when this build must not report. */
export function analyticsWebsiteId(env: { NEXT_PUBLIC_ANALYTICS_WEBSITE_ID?: string | undefined; VERCEL_ENV?: string | undefined }): string | null {
  const id = env.NEXT_PUBLIC_ANALYTICS_WEBSITE_ID?.trim();
  if (env.VERCEL_ENV !== "production" || !id) return null;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

type EventData = Record<string, string | number>;

/** Sends an event if the script is loaded; does nothing otherwise (previews, local runs, blocked script). */
export function track(event: "play" | "preset" | "experiment", data: EventData): void {
  if (typeof window === "undefined") return;
  (window as unknown as { umami?: { track: (event: string, data?: EventData) => void } }).umami?.track(event, data);
}
