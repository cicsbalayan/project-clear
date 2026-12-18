import { sql } from "drizzle-orm"
import {
  bigint,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"

/*
 * C.L.E.A.R is the public, read-only face of the council ledger. The tables
 * live in the CICS membership database (Neon odd-cherry-00063278) and are
 * managed from the CICS Membership console (cicsbalayan/cics-membership-admin),
 * which owns the schema and migrations in lib/db/ledger-schema.ts. This file
 * only mirrors the columns C.L.E.A.R reads. Change a table there first.
 */

/* ------------------------------------------------------------------ */
/* Ledger                                                               */
/* ------------------------------------------------------------------ */

/** Academic year start (Aug–Jul) of a date column. Mirrors lib/terms.ts. */
const academicYearOf = (col: string) =>
  sql.raw(
    `(CASE WHEN EXTRACT(MONTH FROM ${col}) >= 8 THEN EXTRACT(YEAR FROM ${col})::int ELSE EXTRACT(YEAR FROM ${col})::int - 1 END)`
  )

/** first (Aug–Dec), second (Jan–May) or summer (Jun–Jul). Mirrors lib/terms.ts. */
const termOf = (col: string) =>
  sql.raw(
    `(CASE WHEN EXTRACT(MONTH FROM ${col}) >= 8 THEN 'first' WHEN EXTRACT(MONTH FROM ${col}) <= 5 THEN 'second' ELSE 'summer' END)`
  )

/**
 * Council events (Git Started, TECHQUEST, …). Transactions can be tagged
 * with one so students can see what each event cost.
 */
export const event = pgTable(
  "ledger_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    /** First day of the event; decides its academic year and semester. */
    heldOn: date("held_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }),
    description: text("description"),
    academicYear: integer("academic_year")
      .notNull()
      .generatedAlwaysAs(academicYearOf("held_on")),
    term: text("term", { enum: ["first", "second", "summer"] })
      .notNull()
      .generatedAlwaysAs(termOf("held_on")),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ledger_event_period_idx").on(t.academicYear, t.term, t.heldOn),
    check("ledger_event_dates_ordered", sql`${t.endsOn} IS NULL OR ${t.endsOn} >= ${t.heldOn}`),
  ]
)

/**
 * One row per collection or expense. `academic_year` and `term` are
 * generated from `occurred_on`, so academic years appear on their own
 * as soon as a dated transaction lands in them (see lib/terms.ts).
 */
export const transaction = pgTable(
  "ledger_transaction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    kind: text("kind", { enum: ["collection", "expense"] }).notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    /** Whole centavos. ₱1,250.50 is stored as 125050. */
    amountCentavos: bigint("amount_centavos", { mode: "number" }).notNull(),
    /** Who paid or who was paid. */
    counterparty: text("counterparty"),
    /** OR / receipt / voucher number. */
    reference: text("reference"),
    /** Link to the scanned receipt or liquidation document. */
    receiptUrl: text("receipt_url"),
    /** Optional: the event this money was collected or spent for. */
    eventId: uuid("event_id").references(() => event.id, { onDelete: "set null" }),
    /**
     * Membership fees only: SR codes of the students this collection covers
     * (one for a single payment, a whole section for a class collection).
     * Admin-only: never selected by the public ledger. The CICS membership
     * app reads it through /api/v1/membership-payments.
     */
    payerSrCodes: text("payer_sr_codes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    academicYear: integer("academic_year")
      .notNull()
      .generatedAlwaysAs(academicYearOf("occurred_on")),
    term: text("term", { enum: ["first", "second", "summer"] })
      .notNull()
      .generatedAlwaysAs(termOf("occurred_on")),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ledger_transaction_period_idx").on(t.academicYear, t.term, t.occurredOn),
    index("ledger_transaction_date_idx").on(t.occurredOn),
    index("ledger_transaction_event_idx").on(t.eventId),
    index("ledger_transaction_payers_idx").using("gin", t.payerSrCodes),
    check("ledger_transaction_amount_positive", sql`${t.amountCentavos} > 0`),
    check("ledger_transaction_kind_valid", sql`${t.kind} IN ('collection', 'expense')`),
  ]
)

export type Transaction = typeof transaction.$inferSelect
export type Event = typeof event.$inferSelect
