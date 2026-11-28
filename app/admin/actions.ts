"use server"

import { eq, sql } from "drizzle-orm"
import { APIError } from "better-auth/api"
import { headers } from "next/headers"
import { revalidatePath, updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { db } from "@/db"
import { auditLog, event, transaction, user, type Transaction } from "@/db/schema"
import { auth } from "@/lib/auth"
import { CATEGORIES, KINDS, formatPeso, isCategory, parsePesos } from "@/lib/ledger"
import { LEDGER_TAG, getEvent, getTransaction } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import {
  FIRST_ACADEMIC_YEAR,
  TERMS,
  TERM_LABEL,
  academicYearOf,
  ayLabel,
  currentAcademicYear,
  formatDate,
  isIsoDate,
  termRange,
  todayInManila,
  yearRange,
} from "@/lib/terms"

export type FormState = {
  error?: string
  fields?: Record<string, string>
}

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

/* ------------------------------------------------------------------ */
/* Admin accounts                                                       */
/* ------------------------------------------------------------------ */

const adminInput = z.object({
  name: z.string().trim().min(2, "Enter their full name.").max(80),
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  password: z
    .string()
    .min(10, "Use a temporary password of at least 10 characters.")
    .max(128),
})

export async function addAdmin(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireAdmin()
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  }
  const parsed = adminInput.safeParse(raw)
  const fields = { name: raw.name, email: raw.email }
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form.", fields }
  }

  try {
    const { user: created } = await auth.api.createUser({
      body: { ...parsed.data, role: "admin" },
      headers: await headers(),
    })
    await db.insert(auditLog).values({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "add_admin",
      summary: `Added admin ${created.name} (${created.email})`,
    })
  } catch (error) {
    const message =
      error instanceof APIError && /exist/i.test(error.message)
        ? "An account with that email already exists."
        : error instanceof APIError
          ? error.message
          : "Could not create the account. Try again."
    return { error: message, fields }
  }

  revalidatePath("/admin/admins")
  redirect("/admin/admins?added=1")
}

export async function removeAdmin(formData: FormData) {
  const session = await requireAdmin()
  const userId = String(formData.get("userId") ?? "")
  if (!userId || userId === session.user.id) redirect("/admin/admins")

  const [target] = await db
    .select({ name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)
  if (target) {
    await auth.api.removeUser({ body: { userId }, headers: await headers() })
    await db.insert(auditLog).values({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "remove_admin",
      summary: `Removed admin ${target.name} (${target.email})`,
    })
  }
  revalidatePath("/admin/admins")
  redirect("/admin/admins?removed=1")
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() })
  redirect("/admin/login")
}

const passwordInput = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(10, "Use at least 10 characters.").max(128),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "The new passwords don't match.",
  })

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin()
  const parsed = passwordInput.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    })
  } catch (error) {
    return {
      error:
        error instanceof APIError && /password/i.test(error.message)
          ? "Your current password is incorrect."
          : "Couldn't change the password. Try again.",
    }
  }
  redirect("/admin/account?changed=1")
}

/* ------------------------------------------------------------------ */
/* Events                                                               */
/* ------------------------------------------------------------------ */

const eventInput = z.object({
  id: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  name: z
    .string()
    .trim()
    .min(3, "Give the event a name of at least 3 characters.")
    .max(120, "Keep the name under 120 characters."),
  heldOn: z.string().refine(isIsoDate, "Pick the date the event starts."),
  endsOn: z
    .string()
    .refine((v) => v === "" || isIsoDate(v), "Pick a valid end date or leave it blank.")
    .transform((v) => v || null),
  description: optional(500),
})

export async function saveEvent(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireAdmin()
  const raw = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""])
  )
  const fail = (error: string): FormState => ({ error, fields: raw })

  const parsed = eventInput.safeParse(raw)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.")
  const input = parsed.data

  const earliest = yearRange(FIRST_ACADEMIC_YEAR).from
  const latest = yearRange(currentAcademicYear()).to
  if (input.heldOn < earliest || input.heldOn > latest) {
    return fail(`Pick a start date between ${formatDate(earliest)} and ${formatDate(latest)}.`)
  }
  if (input.endsOn && input.endsOn < input.heldOn) {
    return fail("The end date can't be before the start date.")
  }

  const values = {
    name: input.name,
    heldOn: input.heldOn,
    endsOn: input.endsOn,
    description: input.description,
  }
  const actor = { actorId: session.user.id, actorName: session.user.name }

  if (input.id) {
    const before = await getEvent(input.id)
    if (!before) return fail("This event no longer exists. It may have been deleted.")
    await db.batch([
      db
        .update(event)
        .set({ ...values, updatedAt: sql`now()` })
        .where(eq(event.id, input.id)),
      db.insert(auditLog).values({
        ...actor,
        action: "update_event",
        summary: `Edited event "${before.name}" (${formatDate(before.heldOn)})`,
        before: {
          name: before.name,
          heldOn: before.heldOn,
          endsOn: before.endsOn,
          description: before.description,
        },
        after: values,
      }),
    ])
  } else {
    await db.batch([
      db.insert(event).values({ ...values, createdBy: session.user.id }),
      db.insert(auditLog).values({
        ...actor,
        action: "create_event",
        summary: `Added event "${values.name}" (${formatDate(values.heldOn)})`,
        after: values,
      }),
    ])
  }

  updateTag(LEDGER_TAG)
  redirect(
    `/admin/events?year=${academicYearOf(input.heldOn)}&saved=${input.id ? "updated" : "added"}`
  )
}

export async function deleteEvent(formData: FormData) {
  const session = await requireAdmin()
  const id = z.uuid().safeParse(formData.get("id"))
  if (!id.success) redirect("/admin/events")

  const before = await getEvent(id.data)
  if (before) {
    // Linked transactions stay in the ledger; their event link is cleared.
    await db.batch([
      db.delete(event).where(eq(event.id, id.data)),
      db.insert(auditLog).values({
        actorId: session.user.id,
        actorName: session.user.name,
        action: "delete_event",
        summary: `Deleted event "${before.name}" (${formatDate(before.heldOn)}). Its transactions were kept without an event.`,
        before: {
          name: before.name,
          heldOn: before.heldOn,
          endsOn: before.endsOn,
          description: before.description,
        },
      }),
    ])
    updateTag(LEDGER_TAG)
    redirect(`/admin/events?year=${before.academicYear}&saved=deleted`)
  }
  redirect("/admin/events")
}
