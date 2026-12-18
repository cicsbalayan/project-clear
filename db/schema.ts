import { sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"

/*
 * One database for the council: these tables live in the CICS membership
 * database (Neon odd-cherry-00063278). Its admin repo,
 * cicsbalayan/cics-membership-admin, owns the schema and the migrations
 * (lib/db/schema.ts and lib/db/ledger-schema.ts there); this file only
 * mirrors the tables C.L.E.A.R uses. Change a table there first.
 */

/* ------------------------------------------------------------------ */
/* Auth: the membership app's Better Auth tables, shared               */
/* ------------------------------------------------------------------ */

/**
 * Every account: students, console admins (role "admin") and ledger-only
 * officers (role "ledger"). Only the last two can open /admin.
 */
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
  role: text("role"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
})

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .$onUpdate(() => new Date()),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  impersonatedBy: text("impersonated_by"),
})

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .$onUpdate(() => new Date()),
})

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

/** A student's membership; C.L.E.A.R only checks whether one exists. */
export const membership = pgTable("membership", {
  id: uuid("id").primaryKey(),
  userId: text("user_id").notNull(),
})

/** Sign-in throttling shared across serverless instances. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
})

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
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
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
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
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

/** Every change an admin makes to the ledger, with before/after copies. */
export const auditLog = pgTable(
  "ledger_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    /** Copied at write time so the log stays readable if the admin is removed. */
    actorName: text("actor_name").notNull(),
    action: text("action", {
      enum: [
        "create",
        "update",
        "delete",
        "add_admin",
        "remove_admin",
        "create_event",
        "update_event",
        "delete_event",
      ],
    }).notNull(),
    transactionId: uuid("transaction_id"),
    summary: text("summary").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
  },
  (t) => [index("ledger_audit_created_idx").on(t.createdAt)]
)

export type Transaction = typeof transaction.$inferSelect
export type NewTransaction = typeof transaction.$inferInsert
export type AuditEntry = typeof auditLog.$inferSelect
export type Event = typeof event.$inferSelect
