import { waitlistCsv } from "@/lib/admin-data";
import { adminState, readWaitlist } from "@/lib/admin-sources";

export const dynamic = "force-dynamic";

/** The waitlist as CSV, for the owner only. */
export async function GET(): Promise<Response> {
  if ((await adminState()) !== "in") return new Response("Not found", { status: 404 });
  const list = await readWaitlist();
  if (list.state !== "ok") return new Response("Waitlist unavailable", { status: 503 });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(waitlistCsv(list.data), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="phasorama-waitlist-${day}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
