import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"

import { PeriodPicker } from "@/components/period-picker"
import { formatPeso } from "@/lib/ledger"
import { eventsForPeriod, oldestAcademicYear } from "@/lib/queries"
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

export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <>
      <div className="max-w-2xl pt-8 pb-6 sm:pt-12">
        <h1 className="type-display text-balance">What each event cost</h1>
        <p className="mt-3 text-pretty text-ink-2 sm:text-lg">
          The money spent on every council event, anything collected for it, and the
          transactions behind each total.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
        <EventList searchParams={searchParams} />
      </Suspense>
    </>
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
  const events = await eventsForPeriod({ year, term })

  const spent = events.reduce((sum, e) => sum + e.spent, 0)
  const max = Math.max(1, ...events.map((e) => e.spent))
  const label = term === "all" ? ayLabel(year) : `the ${TERM_LABEL[term].toLowerCase()} of ${ayLabel(year)}`
  const query = `?year=${year}&term=${term}`

  return (
    <div className="grid gap-8 lg:grid-cols-[22rem_1fr] lg:items-start lg:gap-10">
      <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
        <PeriodPicker basePath="/events" years={years} year={year} term={term} />
        {events.length > 0 && (
          <p className="rounded-lg bg-surface px-5 py-4 text-ink-2 ring-1 ring-line">
            <span className="type-amount block text-2xl font-semibold text-ink">{formatPeso(spent)}</span>
            spent on {events.length === 1 ? "1 event" : `${events.length} events`} in {label}.
          </p>
        )}
      </aside>

      {events.length === 0 ? (
        <p className="rounded-lg bg-surface px-4 py-10 text-center text-muted ring-1 ring-line">
          No events are recorded for {label} yet.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {events.map((e) => (
            <li key={e.id}>
              <Link
                href={`/events/${e.id}${query}`}
                className="flex h-full flex-col gap-2 rounded-lg bg-surface p-4 ring-1 ring-line transition-shadow hover:ring-cobalt sm:p-5"
              >
                <span className="text-sm text-muted">
                  {formatDate(e.heldOn)}
                  {e.endsOn && e.endsOn !== e.heldOn ? ` to ${formatDate(e.endsOn)}` : ""}
                </span>
                <span className="text-lg leading-snug font-semibold text-balance [font-stretch:108%]">{e.name}</span>
                <span className="mt-auto flex items-baseline justify-between gap-3 pt-2">
                  <span className="text-sm text-ink-2">Spent</span>
                  <span className="type-amount text-lg font-semibold">{formatPeso(e.spent)}</span>
                </span>
                <span aria-hidden className="h-2 rounded-full bg-surface-2">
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
    </div>
  )
}

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}
