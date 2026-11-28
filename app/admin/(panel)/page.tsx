import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"
import { RiAddLine, RiEditLine } from "@remixicon/react"

import { DeleteTransactionButton } from "@/components/admin/delete-button"
import { Flash, buttonClass } from "@/components/admin/fields"
import { LedgerList } from "@/components/ledger-list"
import { PeriodPicker } from "@/components/period-picker"
import { formatPeso } from "@/lib/ledger"
import { listTransactions, periodSummary } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import {
  FIRST_ACADEMIC_YEAR,
  TERM_LABEL,
  academicYears,
  ayLabel,
  currentAcademicYear,
  formatDate,
  parseTerm,
  parseYear,
  termOf,
  termRange,
  todayInManila,
} from "@/lib/terms"

export default function AdminLedgerPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  )
}

const SAVED: Record<string, string> = {
  added: "Transaction added. It's on the public ledger now.",
  updated: "Changes saved. The public ledger shows the update.",
  deleted: "Transaction deleted. The deletion is recorded in Activity.",
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await requireAdmin()
  const sp = await searchParams
  await connection()

  const today = todayInManila()
  const current = currentAcademicYear()
  // Every academic year from the first one CICS ran to today, generated from the calendar.
  const years = academicYears(FIRST_ACADEMIC_YEAR)
  const year = Math.min(parseYear(one(sp.year), current), current)
  const parsedTerm = parseTerm(one(sp.term))
  const term = parsedTerm !== "all" ? parsedTerm : year === current ? termOf(today) : "first"
  const range = termRange(year, term)
  const started = range.from <= today

  const [summary, rows] = await Promise.all([
    periodSummary({ year, term }),
    listTransactions({ year, term }),
  ])
  const saved = SAVED[one(sp.saved) ?? ""]

  const actions = Object.fromEntries(
    rows.map((r) => [
      r.id,
      <>
        <Link href={`/admin/transactions/${r.id}`} className={buttonClass.small}>
          <RiEditLine aria-hidden className="size-4" />
          Edit
        </Link>
        <DeleteTransactionButton id={r.id} description={r.description} />
      </>,
    ])
  )

  return (
    <div className="flex flex-col gap-6">
      {saved && <Flash>{saved}</Flash>}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="lg:w-[28rem]">
          <h1 className="type-title mb-4">Ledger</h1>
          <PeriodPicker basePath="/admin" years={years} year={year} term={term} allowAll={false} />
        </div>
        {started ? (
          <Link href={`/admin/transactions/new?year=${year}&term=${term}`} className={buttonClass.primary}>
            <RiAddLine aria-hidden className="size-5" />
            Add transaction
          </Link>
        ) : (
          <p className="text-sm text-muted lg:max-w-60 lg:text-right">
            {TERM_LABEL[term]} starts {formatDate(range.from, "long")}. Transactions can be added
            once it begins.
          </p>
        )}
      </div>

      <section aria-label={`${TERM_LABEL[term]}, ${ayLabel(year)} totals`} className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-line ring-1 ring-line md:grid-cols-4">
        {[
          ["Carried over", summary.opening],
          ["Collected", summary.collected],
          ["Spent", summary.spent],
          [summary.closing < 0 ? "Deficit" : "Balance", Math.abs(summary.closing)],
        ].map(([label, value]) => (
          <div key={label} className="bg-surface px-4 py-3">
            <p className="text-sm text-muted">{label}</p>
            <p className="type-amount mt-0.5 text-lg font-semibold">{formatPeso(value as number)}</p>
          </div>
        ))}
      </section>

      <LedgerList
        items={rows}
        actions={actions}
        eventBase="/admin/events"
        emptyText={
          started
            ? `Nothing recorded for the ${TERM_LABEL[term].toLowerCase()} of ${ayLabel(year)} yet. Add the first transaction.`
            : `The ${TERM_LABEL[term].toLowerCase()} of ${ayLabel(year)} hasn't started yet.`
        }
      />
    </div>
  )
}

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}
