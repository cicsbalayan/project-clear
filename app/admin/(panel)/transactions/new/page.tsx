import { Suspense } from "react"
import { connection } from "next/server"

import { TransactionForm } from "@/components/admin/transaction-form"
import { CATEGORIES } from "@/lib/ledger"
import { eventOptions } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import {
  FIRST_ACADEMIC_YEAR,
  academicYears,
  currentAcademicYear,
  parseTerm,
  parseYear,
  termOf,
  termRange,
  todayInManila,
} from "@/lib/terms"

export default function NewTransactionPage({ searchParams }: PageProps<"/admin/transactions/new">) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="type-title mb-6">Add a transaction</h1>
      <Suspense fallback={<div className="h-[36rem] animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
        <NewTransaction searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function NewTransaction({
  searchParams,
}: {
  searchParams: PageProps<"/admin/transactions/new">["searchParams"]
}) {
  await requireAdmin()
  const sp = await searchParams
  await connection()

  const today = todayInManila()
  const current = currentAcademicYear()
  const year = Math.min(parseYear(typeof sp.year === "string" ? sp.year : undefined, current), current)
  const parsed = parseTerm(typeof sp.term === "string" ? sp.term : undefined)
  const term = parsed === "all" ? termOf(today) : parsed
  const { from, to } = termRange(year, term)
  const occurredOn = today < from ? from : today > to ? to : today
  const events = await eventOptions()

  return (
    <TransactionForm
      years={academicYears(FIRST_ACADEMIC_YEAR)}
      today={today}
      defaults={{
        year,
        term,
        occurredOn,
        kind: "expense",
        category: CATEGORIES.expense[0],
        description: "",
        amount: "",
        counterparty: "",
        reference: "",
        receiptUrl: "",
        eventId: typeof sp.event === "string" ? sp.event : "",
        payers: "",
      }}
      events={events}
    />
  )
}
