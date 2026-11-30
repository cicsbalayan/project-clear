"use server"

import { eq, sql } from "drizzle-orm"
import { updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import type { FormState } from "@/app/admin/actions"
import { db } from "@/db"
import { auditLog, transaction, type Transaction } from "@/db/schema"
import {
  CATEGORIES,
  KINDS,
  MEMBERSHIP_CATEGORY,
  formatPeso,
  isCategory,
  parsePesos,
} from "@/lib/ledger"
import { parsePayers } from "@/lib/payers"
import { LEDGER_TAG, getEvent, getTransaction } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import {
  FIRST_ACADEMIC_YEAR,
  TERMS,
  TERM_LABEL,
  ayLabel,
  currentAcademicYear,
  formatDate,
  isIsoDate,
  termRange,
  todayInManila,
} from "@/lib/terms"

const MAX_CENTAVOS = 10_000_000_000 // ₱100,000,000.00

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => (v === "" ? null : v))

const transactionInput = z.object({
  id: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  year: z.coerce.number().int(),
  term: z.enum(TERMS),
  occurredOn: z.string().refine(isIsoDate, "Pick a valid date."),
  kind: z.enum(KINDS),
  category: z.string(),
  description: z
    .string()
    .trim()
    .min(3, "Describe the transaction in a few words.")
    .max(200, "Keep the description under 200 characters."),
  amount: z.string(),
  counterparty: optional(120),
  reference: optional(60),
  receiptUrl: optional(500),
  eventId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  /** Only sent while the category is Membership fees. */
  payers: z.string().max(10_000, "That list is too long.").optional().default(""),
})

function snapshot(row: Transaction, eventName: string | null) {
  return {
    eventName,
    occurredOn: row.occurredOn,
    kind: row.kind,
    category: row.category,
    description: row.description,
    amountCentavos: row.amountCentavos,
    counterparty: row.counterparty,
    reference: row.reference,
    receiptUrl: row.receiptUrl,
    payerSrCodes: row.payerSrCodes,
  }
}

function describe(row: Pick<Transaction, "kind" | "amountCentavos" | "description" | "occurredOn">) {
  return `${row.kind} of ${formatPeso(row.amountCentavos)}, "${row.description}" on ${formatDate(row.occurredOn)}`
}

export async function saveTransaction(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireAdmin()
  const raw = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""])
  )
  const fail = (error: string): FormState => ({ error, fields: raw })

  const parsed = transactionInput.safeParse(raw)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.")
  const input = parsed.data

  if (input.year < FIRST_ACADEMIC_YEAR || input.year > currentAcademicYear()) {
    return fail("Pick an academic year from the list.")
  }
  const { from, to } = termRange(input.year, input.term)
  if (input.occurredOn < from || input.occurredOn > to) {
    return fail(
      `${TERM_LABEL[input.term]} of ${ayLabel(input.year)} runs ${formatDate(from)} to ${formatDate(to)}. Pick a date in that range.`
    )
  }
  if (input.occurredOn > todayInManila()) {
    return fail("That date is in the future. Record transactions once they happen.")
  }
  if (!isCategory(input.kind, input.category)) {
    return fail(`Pick a category for this ${input.kind}: ${CATEGORIES[input.kind].join(", ")}.`)
  }
  const amountCentavos = parsePesos(input.amount)
  if (!amountCentavos || amountCentavos <= 0) {
    return fail("Enter an amount in pesos, like 1250 or 1,250.50.")
  }
  if (amountCentavos > MAX_CENTAVOS) {
    return fail("That amount is too large. Double-check it.")
  }
  if (input.receiptUrl) {
    let url: URL | null = null
    try {
      url = new URL(input.receiptUrl)
    } catch {}
    if (!url || url.protocol !== "https:") {
      return fail("The receipt link must be a full https:// address.")
    }
  }

  // Payers only make sense on membership fees; any other category clears them.
  let payerSrCodes: string[] = []
  if (input.kind === "collection" && input.category === MEMBERSHIP_CATEGORY) {
    const payers = parsePayers(input.payers)
    if ("error" in payers) return fail(payers.error)
    payerSrCodes = payers.codes
  }

  let eventName: string | null = null
  if (input.eventId) {
    const linked = await getEvent(input.eventId)
    if (!linked) return fail("That event no longer exists. Pick another or choose no event.")
    eventName = linked.name
  }

  const values = {
    eventId: input.eventId,
    occurredOn: input.occurredOn,
    kind: input.kind,
    category: input.category,
    description: input.description,
    amountCentavos,
    counterparty: input.counterparty,
    reference: input.reference,
    receiptUrl: input.receiptUrl,
    payerSrCodes,
  }
  const actor = { actorId: session.user.id, actorName: session.user.name }

  if (input.id) {
    const before = await getTransaction(input.id)
    if (!before) return fail("This transaction no longer exists. It may have been deleted.")
    const beforeEvent = before.eventId ? ((await getEvent(before.eventId))?.name ?? null) : null
    await db.batch([
      db
        .update(transaction)
        .set({ ...values, updatedBy: session.user.id, updatedAt: sql`now()` })
        .where(eq(transaction.id, input.id)),
      db.insert(auditLog).values({
        ...actor,
        action: "update",
        transactionId: input.id,
        summary: `Edited ${describe(before)}`,
        before: snapshot(before, beforeEvent),
        after: { ...values, eventName },
      }),
    ])
  } else {
    const id = crypto.randomUUID()
    await db.batch([
      db.insert(transaction).values({
        id,
        ...values,
        createdBy: session.user.id,
        updatedBy: session.user.id,
      }),
      db.insert(auditLog).values({
        ...actor,
        action: "create",
        transactionId: id,
        summary: `Added ${describe(values)}${eventName ? ` for ${eventName}` : ""}`,
        after: { ...values, eventName },
      }),
    ])
  }

  updateTag(LEDGER_TAG)
  redirect(`/admin?year=${input.year}&term=${input.term}&saved=${input.id ? "updated" : "added"}`)
}

export async function deleteTransaction(formData: FormData) {
  const session = await requireAdmin()
  const id = z.uuid().safeParse(formData.get("id"))
  if (!id.success) redirect("/admin")

  const before = await getTransaction(id.data)
  if (before) {
    await db.batch([
      db.delete(transaction).where(eq(transaction.id, id.data)),
      db.insert(auditLog).values({
        actorId: session.user.id,
        actorName: session.user.name,
        action: "delete",
        transactionId: id.data,
        summary: `Deleted ${describe(before)}`,
        before: snapshot(before, null),
      }),
    ])
    updateTag(LEDGER_TAG)
    redirect(`/admin?year=${before.academicYear}&term=${before.term}&saved=deleted`)
  }
  redirect("/admin")
}
