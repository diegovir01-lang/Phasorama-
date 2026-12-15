import { NextResponse } from "next/server";
import { initialOf, type Me } from "@/lib/billing/menu";
import { billingHere, readAccount } from "@/lib/billing/server";

export const dynamic = "force-dynamic";

/** Who is signed in, for the account icon in the static pages' headers (ADR-027). Personal: never cached. */
export async function GET(): Promise<NextResponse<Me>> {
  const headers = { "Cache-Control": "private, no-store" };
  const { accounts } = await billingHere();
  if (!accounts) return NextResponse.json({ visible: false }, { headers });
  const account = await readAccount();
  if (!account)
    return NextResponse.json({ visible: true, signedIn: false }, { headers });
  return NextResponse.json(
    {
      visible: true,
      signedIn: true,
      initial: initialOf(account.email),
      email: account.email,
      plan: account.plan,
    },
    { headers },
  );
}
