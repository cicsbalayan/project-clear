import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"

import { ChainData } from "@/components/chain/chain-data"
import { ChainSection, SectionTitle } from "@/components/chain/chain-section"
import { PeriodPicker } from "@/components/period-picker"
import { toBlocks, type ChainScene, type ChainShot } from "@/lib/chain"
import { formatPeso } from "@/lib/ledger"
import { eventsForPeriod, listTransactions, oldestAcademicYear, periodRange } from "@/lib/queries"
import {
  TERM_LABEL,
  academicYears,
  ayLabel,
  currentAcademicYear,
  formatDate,
  parseTerm,
  parseYear,
} from "@/lib/terms"

export const metadata: Metadata = { title: "Events" }

const SHOTS: ChainShot[] = [
  { id: "events", label: "Events", shotName: "Event blocks", focus: "overview", highlight: "all" },
  { id: "event-list", label: "Each event", shotName: "Event spending", focus: "outflow", highlight: "expense" },
]

export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <Suspense
      fallback={
        <section className="flex min-h-svh flex-col justify-end px-4 pt-[46svh] pb-24 lg:justify-center lg:px-10">
          <h1 className="type-display">What each event cost</h1>
        </section>
      }
    >
      <EventList searchParams={searchParams} />
    </Suspense>
  )
}

async function EventList({ searchParams }: { searchParams: PageProps<"/events">["searchParams"] }) {
  const sp = await searchParams
  await connection()

  const years = academicYears(await oldestAcademicYear())
  const current = currentAcademicYear()
  const year = Math.min(Math.max(parseYear(one(sp.year), current), years.at(-1)!), current)
  // Events are few per semester, so the whole year is the default view.
  const term = parseTerm(one(sp.term))
  const period = { year, term }
  const range = periodRange(period)
  const [events, rows] = await Promise.all([eventsForPeriod(period), listTransactions(period)])

  const spent = events.reduce((sum, e) => sum + e.spent, 0)
  const max = Math.max(1, ...events.map((e) => e.spent))
  const label = term === "all" ? ayLabel(year) : `the ${TERM_LABEL[term].toLowerCase()} of ${ayLabel(year)}`
  const query = `?year=${year}&term=${term}`
  const tagged = rows.filter((r) => r.eventId)

  const scene: ChainScene = {
    key: `events-${year}-${term}-${tagged.length}-${spent}`,
    blocks: toBlocks(tagged, { id: "genesis-events", date: range.from, amount: 0, label: "Event spending" }),
    genesisLabel: "Event spending",
    headLabel: "Spent on events",
    headValue: spent,
    shots: SHOTS,
  }

  return (
    <>
      <ChainData scene={scene} />

      <ChainSection id="events" bare>
        <h1 id="events-title" className="type-display text-balance">
          What each event cost
        </h1>
        <p className="mt-4 max-w-[34rem] text-pretty text-ink-2 sm:text-lg">
          The chain now holds only transactions tagged with an event: what was spent on each, and
          anything collected for it.
        </p>
        <div className="mt-6">
          <PeriodPicker basePath="/events" years={years} year={year} term={term} />
        </div>
        {events.length > 0 && (
          <p className="mt-5 text-ink-2">
            <span className="type-amount block text-2xl font-semibold text-ink">{formatPeso(spent)}</span>
            spent on {events.length === 1 ? "1 event" : `${events.length} events`} in {label}.
          </p>
        )}
      </ChainSection>

      <ChainSection id="event-list" wide>
        <SectionTitle id="event-list">Events in {label}</SectionTitle>
        {events.length === 0 ? (
          <p className="rounded-md bg-surface-2 px-4 py-8 text-center text-muted ring-1 ring-line">
            No events are recorded for {label} yet.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {events.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/events/${e.id}${query}`}
                  className="flex h-full flex-col gap-2 rounded-md bg-surface-2 p-4 ring-1 ring-line transition-shadow hover:ring-[#5ce1ff]"
                >
                  <span className="text-sm text-muted">
                    {formatDate(e.heldOn)}
                    {e.endsOn && e.endsOn !== e.heldOn ? ` to ${formatDate(e.endsOn)}` : ""}
                  </span>
                  <span className="leading-snug font-semibold text-balance [font-stretch:108%]">{e.name}</span>
                  <span className="mt-auto flex items-baseline justify-between gap-3 pt-2">
                    <span className="text-sm text-ink-2">Spent</span>
                    <span className="type-amount font-semibold">{formatPeso(e.spent)}</span>
                  </span>
                  <span aria-hidden className="h-2 rounded-full bg-surface">
                    <span
                      className="block h-full rounded-full bg-out"
                      style={{ width: `${e.spent ? Math.max((e.spent / max) * 100, 2) : 0}%` }}
                    />
                  </span>
                  <span className="flex flex-wrap gap-x-3 text-sm text-muted">
                    {e.collected > 0 && <span>Collected {formatPeso(e.collected)}</span>}
                    <span>{e.count === 1 ? "1 transaction" : `${e.count} transactions`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </ChainSection>
    </>
  )
}

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}
