import "server-only"

import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm"
import { cacheLife, cacheTag } from "next/cache"

import { db } from "@/db"
import { auditLog, event, transaction, user } from "@/db/schema"
import { LEDGER_ROLES } from "@/lib/roles"
import { termRange, yearRange, type Term } from "@/lib/terms"

export type Period = { year: number; term: Term | "all" }

/** Every admin write calls updateTag(LEDGER_TAG), so cached reads stay exact. */
export const LEDGER_TAG = "ledger"

function ledgerCache() {
  cacheTag(LEDGER_TAG)
  cacheLife("days")
}

export function periodRange({ year, term }: Period) {
  return term === "all" ? yearRange(year) : termRange(year, term)
}

const signed = sql<number>`CASE WHEN ${transaction.kind} = 'collection' THEN ${transaction.amountCentavos} ELSE -${transaction.amountCentavos} END`

/** Oldest academic year with any transaction, or null when the ledger is empty. */
export async function oldestAcademicYear() {
  "use cache"
  ledgerCache()

  const [row] = await db
    .select({ year: sql<number | null>`MIN(${transaction.academicYear})` })
    .from(transaction)
  return row?.year ?? null
}

/**
 * Opening balance (everything before the period), money in and out during
 * the period, and the closing balance.
 */
export async function periodSummary(period: Period) {
  "use cache"
  ledgerCache()

  const { from, to } = periodRange(period)
  const [row] = await db
    .select({
      opening: sql<string>`COALESCE(SUM(${signed}) FILTER (WHERE ${transaction.occurredOn} < ${from}), 0)`,
      collected: sql<string>`COALESCE(SUM(${transaction.amountCentavos}) FILTER (WHERE ${transaction.kind} = 'collection' AND ${transaction.occurredOn} BETWEEN ${from} AND ${to}), 0)`,
      spent: sql<string>`COALESCE(SUM(${transaction.amountCentavos}) FILTER (WHERE ${transaction.kind} = 'expense' AND ${transaction.occurredOn} BETWEEN ${from} AND ${to}), 0)`,
      count: sql<string>`COUNT(*) FILTER (WHERE ${transaction.occurredOn} BETWEEN ${from} AND ${to})`,
      lastUpdated: sql<string | null>`MAX(${transaction.updatedAt})`,
    })
    .from(transaction)
    .where(lte(transaction.occurredOn, to))

  const opening = Number(row?.opening ?? 0)
  const collected = Number(row?.collected ?? 0)
  const spent = Number(row?.spent ?? 0)
  return {
    opening,
    collected,
    spent,
    closing: opening + collected - spent,
    count: Number(row?.count ?? 0),
    lastUpdated: row?.lastUpdated ?? null,
  }
}

export async function categoryTotals(period: Period) {
  "use cache"
  ledgerCache()

  const { from, to } = periodRange(period)
  const rows = await db
    .select({
      kind: transaction.kind,
      category: transaction.category,
      total: sql<string>`SUM(${transaction.amountCentavos})`,
      count: sql<string>`COUNT(*)`,
    })
    .from(transaction)
    .where(and(gte(transaction.occurredOn, from), lte(transaction.occurredOn, to)))
    .groupBy(transaction.kind, transaction.category)
    .orderBy(desc(sql`SUM(${transaction.amountCentavos})`))
  return rows.map((r) => ({ ...r, total: Number(r.total), count: Number(r.count) }))
}

export async function monthlyTotals(period: Period) {
  "use cache"
  ledgerCache()

  const { from, to } = periodRange(period)
  const month = sql<string>`TO_CHAR(${transaction.occurredOn}, 'YYYY-MM')`
  const rows = await db
    .select({
      month,
      collected: sql<string>`COALESCE(SUM(${transaction.amountCentavos}) FILTER (WHERE ${transaction.kind} = 'collection'), 0)`,
      spent: sql<string>`COALESCE(SUM(${transaction.amountCentavos}) FILTER (WHERE ${transaction.kind} = 'expense'), 0)`,
    })
    .from(transaction)
    .where(and(gte(transaction.occurredOn, from), lte(transaction.occurredOn, to)))
    .groupBy(month)
    .orderBy(asc(month))
  return rows.map((r) => ({
    month: r.month,
    collected: Number(r.collected),
    spent: Number(r.spent),
  }))
}

const ledgerColumns = {
  id: transaction.id,
  occurredOn: transaction.occurredOn,
  kind: transaction.kind,
  category: transaction.category,
  description: transaction.description,
  amountCentavos: transaction.amountCentavos,
  counterparty: transaction.counterparty,
  reference: transaction.reference,
  receiptUrl: transaction.receiptUrl,
  term: transaction.term,
  eventId: transaction.eventId,
  eventName: event.name,
}

/** Public ledger rows. No admin identities are exposed. */
export async function listTransactions(period: Period, limit = 2000) {
  "use cache"
  ledgerCache()

  const { from, to } = periodRange(period)
  return db
    .select(ledgerColumns)
    .from(transaction)
    .leftJoin(event, eq(event.id, transaction.eventId))
    .where(and(gte(transaction.occurredOn, from), lte(transaction.occurredOn, to)))
    .orderBy(desc(transaction.occurredOn), desc(transaction.createdAt))
    .limit(limit)
}

export type LedgerRow = Awaited<ReturnType<typeof listTransactions>>[number]

export async function getTransaction(id: string) {
  const [row] = await db.select().from(transaction).where(eq(transaction.id, id)).limit(1)
  return row ?? null
}

/** Everyone who can manage the ledger: console admins first, then ledger officers. */
export async function listAdmins() {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(inArray(user.role, [...LEDGER_ROLES]))
    .orderBy(asc(user.role), asc(user.createdAt))
}

export async function recentActivity(limit = 100) {
  return db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(limit)
}

/* ------------------------------------------------------------------ */
/* Events                                                               */
/* ------------------------------------------------------------------ */

const eventTotals = {
  spent: sql<string>`COALESCE(SUM(${transaction.amountCentavos}) FILTER (WHERE ${transaction.kind} = 'expense'), 0)`,
  collected: sql<string>`COALESCE(SUM(${transaction.amountCentavos}) FILTER (WHERE ${transaction.kind} = 'collection'), 0)`,
  count: sql<string>`COUNT(${transaction.id})`,
}

function withTotals<T extends { spent: string; collected: string; count: string }>(row: T) {
  return { ...row, spent: Number(row.spent), collected: Number(row.collected), count: Number(row.count) }
}

/** Events held in a period, with what was spent and collected for each. */
export async function eventsForPeriod(period: Period) {
  "use cache"
  ledgerCache()

  const { from, to } = periodRange(period)
  const rows = await db
    .select({
      id: event.id,
      name: event.name,
      heldOn: event.heldOn,
      endsOn: event.endsOn,
      description: event.description,
      ...eventTotals,
    })
    .from(event)
    .leftJoin(transaction, eq(transaction.eventId, event.id))
    .where(and(gte(event.heldOn, from), lte(event.heldOn, to)))
    .groupBy(event.id)
    .orderBy(desc(event.heldOn), asc(event.name))
  return rows.map(withTotals)
}

export async function eventDetail(id: string) {
  "use cache"
  ledgerCache()

  const [row] = await db
    .select({
      id: event.id,
      name: event.name,
      heldOn: event.heldOn,
      endsOn: event.endsOn,
      description: event.description,
      academicYear: event.academicYear,
      term: event.term,
      ...eventTotals,
    })
    .from(event)
    .leftJoin(transaction, eq(transaction.eventId, event.id))
    .where(eq(event.id, id))
    .groupBy(event.id)
  if (!row) return null

  const [categories, items] = await Promise.all([
    db
      .select({
        kind: transaction.kind,
        category: transaction.category,
        total: sql<string>`SUM(${transaction.amountCentavos})`,
        count: sql<string>`COUNT(*)`,
      })
      .from(transaction)
      .where(eq(transaction.eventId, id))
      .groupBy(transaction.kind, transaction.category)
      .orderBy(desc(sql`SUM(${transaction.amountCentavos})`)),
    db
      .select(ledgerColumns)
      .from(transaction)
      .leftJoin(event, eq(event.id, transaction.eventId))
      .where(eq(transaction.eventId, id))
      .orderBy(desc(transaction.occurredOn), desc(transaction.createdAt)),
  ])

  return {
    event: withTotals(row),
    categories: categories.map((c) => ({ ...c, total: Number(c.total), count: Number(c.count) })),
    items,
  }
}

/** Every event, newest first, for the admin transaction form's picker. */
export async function eventOptions() {
  "use cache"
  ledgerCache()

  return db
    .select({ id: event.id, name: event.name, heldOn: event.heldOn, academicYear: event.academicYear })
    .from(event)
    .orderBy(desc(event.heldOn), asc(event.name))
    .limit(1000)
}

export type EventOption = Awaited<ReturnType<typeof eventOptions>>[number]

export async function getEvent(id: string) {
  const [row] = await db.select().from(event).where(eq(event.id, id)).limit(1)
  return row ?? null
}
