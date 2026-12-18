"use server"

import { eq, sql } from "drizzle-orm"
import { APIError } from "better-auth/api"
import { headers } from "next/headers"
import { revalidatePath, updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { db } from "@/db"
import { auditLog, event, membership, session as sessionTable, user } from "@/db/schema"
import { auth } from "@/lib/auth"
import { LEDGER_TAG, getEvent } from "@/lib/queries"
import { isLedgerRole } from "@/lib/roles"
import { requireAdmin } from "@/lib/session"
import {
  FIRST_ACADEMIC_YEAR,
  academicYearOf,
  currentAcademicYear,
  formatDate,
  isIsoDate,
  yearRange,
} from "@/lib/terms"

export type FormState = {
  error?: string
  fields?: Record<string, string>
}

// Transactions live in ./transaction-actions.ts.

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => (v === "" ? null : v))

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
  const actor = { actorId: session.user.id, actorName: session.user.name }

  // Accounts are shared with the CICS membership app, so the email may
  // already be a student's. Give that account ledger access; it keeps its
  // own password.
  const [existing] = await db
    .select({ id: user.id, name: user.name, role: user.role })
    .from(user)
    .where(eq(user.email, parsed.data.email))
    .limit(1)
  if (existing) {
    if (isLedgerRole(existing.role)) {
      return { error: `${existing.name} can already manage the ledger.`, fields }
    }
    await db.batch([
      db.update(user).set({ role: "ledger" }).where(eq(user.id, existing.id)),
      db.insert(auditLog).values({
        ...actor,
        action: "add_admin",
        summary: `Gave ${existing.name} (${parsed.data.email}) access to the ledger`,
      }),
    ])
    revalidatePath("/admin/admins")
    redirect("/admin/admins?added=existing")
  }

  try {
    // A server call with no request headers: requireAdmin above is the
    // check. Ledger officers aren't Better Auth admins, so passing their
    // session would be refused.
    const { user: created } = await auth.api.createUser({
      body: { ...parsed.data, role: "ledger" },
    })
    await db.insert(auditLog).values({
      ...actor,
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

/**
 * Removes a ledger officer. Console admins are managed in the CICS
 * Membership console, so they're left alone here.
 */
export async function removeAdmin(formData: FormData) {
  const session = await requireAdmin()
  const userId = String(formData.get("userId") ?? "")
  if (!userId || userId === session.user.id) redirect("/admin/admins")

  const [target] = await db
    .select({ name: user.name, email: user.email, role: user.role })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)
  if (target?.role === "ledger") {
    const [member] = await db
      .select({ id: membership.id })
      .from(membership)
      .where(eq(membership.userId, userId))
      .limit(1)
    const audit = db.insert(auditLog).values({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "remove_admin",
      summary: `Removed admin ${target.name} (${target.email})`,
    })
    if (member) {
      // A student who also kept the books keeps their membership: drop the
      // ledger access and sign them out everywhere.
      await db.batch([
        db.update(user).set({ role: "user" }).where(eq(user.id, userId)),
        db.delete(sessionTable).where(eq(sessionTable.userId, userId)),
        audit,
      ])
    } else {
      // Sessions and the password go with the account (cascade). Their
      // ledger entries keep their history; the author becomes unknown.
      await db.batch([db.delete(user).where(eq(user.id, userId)), audit])
    }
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
