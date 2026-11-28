import { Suspense } from "react"
import { connection } from "next/server"

import { ChainData } from "@/components/chain/chain-data"
import { ChainSection, SectionTitle } from "@/components/chain/chain-section"
import { CategoryBars, MonthChart } from "@/components/charts"
import { LedgerList } from "@/components/ledger-list"
import { PeriodPicker } from "@/components/period-picker"
import { Statement } from "@/components/statement"
import { toBlocks, type ChainScene, type ChainShot } from "@/lib/chain"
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

/** One camera per section, each aimed at a different part of the chain. */
const SHOTS: ChainShot[] = [
  { id: "home", label: "Home", shotName: "The whole chain", focus: "overview", highlight: "all" },
  { id: "balance", label: "Balance", shotName: "Newest block", focus: "head", highlight: "all" },
  { id: "spending", label: "Spending", shotName: "Expense blocks", focus: "outflow", highlight: "expense" },
  { id: "sources", label: "Sources", shotName: "Collection blocks", focus: "inflow", highlight: "collection" },
  { id: "months", label: "Months", shotName: "Month markers", focus: "epochs", highlight: "all" },
  { id: "ledger", label: "Ledger", shotName: "Genesis block", focus: "genesis", highlight: "all" },
]

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<HeroFallback />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  )
}

async function Overview({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const sp = await searchParams
  await connection()

  const years = academicYears(await oldestAcademicYear())
  const current = currentAcademicYear()
  const year = Math.min(Math.max(parseYear(first(sp.year), current), years.at(-1)!), current)
  // Default: the semester we're in for this year, the whole year for past years.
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

  const scene: ChainScene = {
    key: `overview-${year}-${term}-${summary.count}-${summary.lastUpdated ?? "none"}`,
    blocks: toBlocks(rows, { id: "genesis", date: range.from, amount: summary.opening, label: "Carried over" }),
    genesisLabel: "Carried over",
    headLabel: summary.closing < 0 ? "Deficit" : "Balance",
    headValue: Math.abs(summary.closing),
    shots: SHOTS,
  }

  return (
    <>
      <ChainData scene={scene} />

      <ChainSection id="home" bare>
        <h1 id="home-title" className="type-display text-balance">
          Where CICS funds go
        </h1>
        <p className="mt-4 max-w-[34rem] text-pretty text-ink-2 sm:text-lg">
          Every peso the CICS Student Council collects and spends is a block on this chain, in
          date order with its receipt. Blue blocks are collections, orange blocks are expenses.
        </p>
        <div className="mt-6">
          <PeriodPicker basePath="/" years={years} year={year} term={term} />
        </div>
        <p className="mt-5 text-sm text-muted">
          Scroll to move the camera along the chain, or press Free look and tap any block.
        </p>
      </ChainSection>

      <ChainSection id="balance">
        <Statement titleId="balance-title" year={year} term={term} range={range} summary={summary} />
      </ChainSection>

      <ChainSection id="spending">
        <SectionTitle id="spending">Where the money went</SectionTitle>
        <CategoryBars
          kind="expense"
          rows={categories.filter((c) => c.kind === "expense")}
          emptyText={`Nothing spent in the ${label} yet.`}
        />
      </ChainSection>

      <ChainSection id="sources">
        <SectionTitle id="sources">Where the money came from</SectionTitle>
        <CategoryBars
          kind="collection"
          rows={categories.filter((c) => c.kind === "collection")}
          emptyText={`Nothing collected in the ${label} yet.`}
        />
      </ChainSection>

      <ChainSection id="months">
        <SectionTitle id="months">Month by month</SectionTitle>
        <MonthChart rows={months} range={range} />
      </ChainSection>

      <ChainSection id="ledger" wide>
        <SectionTitle id="ledger">Every transaction</SectionTitle>
        <LedgerList items={rows} emptyText={`No transactions are recorded for the ${label} yet.`} />
      </ChainSection>
    </>
  )
}

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}

function HeroFallback() {
  return (
    <section className="flex min-h-svh flex-col justify-end px-4 pt-[46svh] pb-24 sm:px-6 lg:justify-center lg:px-10 lg:pt-28 2xl:px-20">
      <div className="max-w-[34rem]">
        <h1 className="type-display text-balance">Where CICS funds go</h1>
        <div aria-hidden className="mt-6 flex animate-pulse flex-col gap-3">
          <div className="h-11 rounded-md bg-surface" />
          <div className="h-14 rounded-lg bg-surface" />
        </div>
      </div>
    </section>
  )
}
