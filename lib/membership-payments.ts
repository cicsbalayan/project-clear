import "server-only"

import { createHash, timingSafeEqual } from "node:crypto"
import { and, arrayContains, desc, eq, sql } from "drizzle-orm"
import { cacheLife, cacheTag } from "next/cache"

import { db } from "@/db"
import { event, transaction } from "@/db/schema"
import { MEMBERSHIP_CATEGORY } from "@/lib/ledger"
import { LEDGER_TAG } from "@/lib/queries"
import { TERM_LABEL, ayLabel } from "@/lib/terms"

/**
 * Membership-fee collections that list this SR code as a payer, newest
 * first. Cached with the rest of the ledger, so every console change
 * refreshes it (see LEDGER_TAG). Other payers' SR codes never leave this function.
 */
export async function membershipPayments(srCode: string) {
  "use cache"
  cacheTag(LEDGER_TAG)
  cacheLife("hours")

  const rows = await db
    .select({
      id: transaction.id,
      paidOn: transaction.occurredOn,
      description: transaction.description,
      amountCentavos: transaction.amountCentavos,
      reference: transaction.reference,
      receiptUrl: transaction.receiptUrl,
      academicYear: transaction.academicYear,
      term: transaction.term,
      groupSize: sql<number>`cardinality(${transaction.payerSrCodes})`,
      eventName: event.name,
    })
    .from(transaction)
    .leftJoin(event, eq(event.id, transaction.eventId))
    .where(
      and(
        eq(transaction.kind, "collection"),
        eq(transaction.category, MEMBERSHIP_CATEGORY),
        arrayContains(transaction.payerSrCodes, [srCode])
      )
    )
    .orderBy(desc(transaction.occurredOn), desc(transaction.createdAt))
    .limit(200)

  return rows.map((r) => ({
    ...r,
    groupSize: Number(r.groupSize),
    period: `${TERM_LABEL[r.term]}, ${ayLabel(r.academicYear)}`,
  }))
}

export type MembershipPayment = Awaited<ReturnType<typeof membershipPayments>>[number]

/**
 * Checks `Authorization: Bearer <MEMBERSHIP_API_KEY>`. Hashing both sides
 * first gives equal-length buffers, so the comparison is constant-time.
 * Returns null when the key isn't configured, which turns the API off.
 */
export function membershipKeyMatches(header: string | null): boolean | null {
  const key = process.env.MEMBERSHIP_API_KEY?.trim()
  if (!key) return null
  const given = header?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim()
  if (!given) return false
  const digest = (v: string) => createHash("sha256").update(v).digest()
  return timingSafeEqual(digest(given), digest(key))
}
