import { revalidateTag } from "next/cache"

import { membershipKeyMatches } from "@/lib/membership-payments"
import { LEDGER_TAG } from "@/lib/queries"

/**
 * POST /api/v1/revalidate
 *
 * The CICS Membership console calls this after every change it makes to the
 * ledger, with the same key as the payments API (MEMBERSHIP_API_KEY here,
 * CLEAR_API_KEY there). It expires every cached ledger read, so the next
 * visitor sees the change.
 */

const noStore = { "Cache-Control": "private, no-store" }

export async function POST(request: Request) {
  const ok = membershipKeyMatches(request.headers.get("authorization"))
  if (ok === null) {
    return Response.json({ error: "Revalidation isn't set up on this ledger." }, { status: 503, headers: noStore })
  }
  if (!ok) return Response.json({ error: "Missing or wrong API key." }, { status: 401, headers: noStore })

  revalidateTag(LEDGER_TAG, { expire: 0 })
  return Response.json({ revalidated: true }, { headers: noStore })
}
