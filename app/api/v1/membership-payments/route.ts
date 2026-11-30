import { membershipKeyMatches, membershipPayments } from "@/lib/membership-payments"
import { SR_CODE } from "@/lib/payers"

/**
 * GET /api/v1/membership-payments?srCode=23-12345
 *
 * For the CICS membership admin server only (it holds MEMBERSHIP_API_KEY
 * and asks on behalf of a signed-in student). Returns the membership-fee
 * collections that list the SR code as a payer. Never cached by browsers
 * or the CDN, since the answer is about one student.
 */

const noStore = { "Cache-Control": "private, no-store" }

function error(status: number, message: string) {
  return Response.json({ error: message }, { status, headers: noStore })
}

export async function GET(request: Request) {
  const ok = membershipKeyMatches(request.headers.get("authorization"))
  if (ok === null) return error(503, "Membership payments aren't set up on this ledger.")
  if (!ok) return error(401, "Missing or wrong API key.")

  const srCode = new URL(request.url).searchParams.get("srCode")?.trim() ?? ""
  if (!SR_CODE.test(srCode)) return error(400, "Pass srCode in the 23-12345 format.")

  const payments = await membershipPayments(srCode)
  return Response.json({ srCode, payments }, { headers: noStore })
}
