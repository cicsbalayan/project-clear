import { Suspense } from "react"
import { connection } from "next/server"

import { CategoryBars, MonthChart } from "@/components/charts"
import { LedgerList } from "@/components/ledger-list"
import { PeriodPicker } from "@/components/period-picker"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { Statement } from "@/components/statement"
import {
  categoryTotals,
  listTransactions,
  monthlyTotals,
  oldestAcademicYear,
  periodRange,
  periodSummary,
} from "@/lib/queries"
import {
  TERM_LABEL,
  academicYears,
  ayLabel,
  currentAcademicYear,
  parseTerm,
  parseYear,
  termOf,
  todayInManila,
} from "@/lib/terms"

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl pt-8 pb-6 sm:pt-12">
          <h1 className="type-display text-balance">Where CICS funds go</h1>
          <p className="mt-3 text-pretty text-ink-2 sm:text-lg">
            Every peso the CICS Student Council collects and spends, recorded by date with its
            receipt. Pick a semester to see the balance, what the money went to, and each
            transaction.
          </p>
        </div>
        <Suspense fallback={<LedgerSkeleton />}>
          <PublicLedger searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  )
}

async function PublicLedger({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const sp = await searchParams
  await connection()

  const years = academicYears(await oldestAcademicYear())
  const current = currentAcademicYear()
  const year = Math.min(Math.max(parseYear(first(sp.year), current), years.at(-1)!), current)
  // Default: the semester we're in now for this year, the whole year for past years.
  const term = sp.term ? parseTerm(first(sp.term)) : year === current ? termOf(todayInManila()) : "all"
  const period = { year, term }
  const range = periodRange(period)

  const [summary, categories, months, rows] = await Promise.all([
    periodSummary(period),
    categoryTotals(period),
    monthlyTotals(period),
    listTransactions(period),
  ])
  const label = term === "all" ? ayLabel(year) : `${TERM_LABEL[term].toLowerCase()} of ${ayLabel(year)}`

  return (
    <div className="grid gap-8 lg:grid-cols-[22rem_1fr] lg:items-start lg:gap-10">
      <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
        <PeriodPicker basePath="/" years={years} year={year} term={term} />
        <Statement year={year} term={term} range={range} summary={summary} />
      </aside>

      <div className="flex min-w-0 flex-col gap-10">
        <Section id="spending" title="Where the money went">
          <CategoryBars
            kind="expense"
            rows={categories.filter((c) => c.kind === "expense")}
            emptyText={`Nothing spent in the ${label} yet.`}
          />
        </Section>

        <Section id="sources" title="Where the money came from">
          <CategoryBars
            kind="collection"
            rows={categories.filter((c) => c.kind === "collection")}
            emptyText={`Nothing collected in the ${label} yet.`}
          />
        </Section>

        <Section id="months" title="Month by month">
          <MonthChart rows={months} range={range} />
        </Section>

        <Section id="ledger" title="Every transaction">
          <LedgerList
            items={rows}
            emptyText={`No transactions are recorded for the ${label} yet.`}
          />
        </Section>
      </div>
    </div>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="type-title mb-4">
        {title}
      </h2>
      {children}
    </section>
  )
}

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}

function LedgerSkeleton() {
  return (
    <div aria-hidden className="grid animate-pulse gap-8 lg:grid-cols-[22rem_1fr] lg:gap-10">
      <div className="flex flex-col gap-5">
        <div className="h-11 rounded-md bg-line" />
        <div className="h-14 rounded-lg bg-line" />
        <div className="h-80 rounded-lg bg-surface ring-1 ring-line" />
      </div>
      <div className="flex flex-col gap-4">
        <div className="h-7 w-56 rounded bg-line" />
        <div className="h-40 rounded-lg bg-surface ring-1 ring-line" />
        <div className="h-7 w-56 rounded bg-line" />
        <div className="h-64 rounded-lg bg-surface ring-1 ring-line" />
      </div>
    </div>
  )
}
