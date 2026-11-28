import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"
import { RiEditLine } from "@remixicon/react"

import { DeleteEventButton } from "@/components/admin/delete-event-button"
import { EventForm } from "@/components/admin/event-form"
import { Flash, buttonClass } from "@/components/admin/fields"
import { PeriodPicker } from "@/components/period-picker"
import { formatPeso } from "@/lib/ledger"
import { eventsForPeriod } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import {
  FIRST_ACADEMIC_YEAR,
  academicYears,
  ayLabel,
  currentAcademicYear,
  formatDate,
  parseTerm,
  parseYear,
  todayInManila,
  yearRange,
} from "@/lib/terms"

const SAVED: Record<string, string> = {
  added: "Event added. Tag transactions with it from the transaction form.",
  updated: "Event saved.",
  deleted: "Event deleted. Its transactions are still in the ledger.",
}

export default function AdminEventsPage({ searchParams }: PageProps<"/admin/events">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
      <EventsAdmin searchParams={searchParams} />
    </Suspense>
  )
}

async function EventsAdmin({ searchParams }: { searchParams: PageProps<"/admin/events">["searchParams"] }) {
  await requireAdmin()
  const sp = await searchParams
  await connection()

  const current = currentAcademicYear()
  const year = Math.min(parseYear(one(sp.year), current), current)
  const term = parseTerm(one(sp.term))
  const events = await eventsForPeriod({ year, term })
  const saved = SAVED[one(sp.saved) ?? ""]
  const today = todayInManila()
  const maxDate = yearRange(current).to

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
      <section className="flex min-w-0 flex-col gap-5">
        {saved && <Flash>{saved}</Flash>}
        <div>
          <h1 className="type-title">Events</h1>
          <p className="mt-2 max-w-xl text-pretty text-muted">
            Tag collections and expenses with an event so students can see what each one cost.
          </p>
        </div>
        <PeriodPicker
          basePath="/admin/events"
          years={academicYears(FIRST_ACADEMIC_YEAR)}
          year={year}
          term={term}
        />
        {events.length === 0 ? (
          <p className="rounded-lg bg-surface px-4 py-10 text-center text-muted ring-1 ring-line">
            No events in {ayLabel(year)}
            {term === "all" ? "" : " for this semester"} yet. Add one with the form.
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg bg-surface ring-1 ring-line">
            {events.map((e) => (
              <li key={e.id} className="flex flex-col gap-2 px-4 py-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-medium">{e.name}</p>
                  <p className="type-amount font-semibold">
                    <span className="sr-only">Spent </span>
                    {formatPeso(e.spent)}
                  </p>
                </div>
                <p className="flex flex-wrap gap-x-3 text-sm text-muted">
                  <span>
                    {formatDate(e.heldOn)}
                    {e.endsOn && e.endsOn !== e.heldOn ? ` to ${formatDate(e.endsOn)}` : ""}
                  </span>
                  <span>{e.count === 1 ? "1 transaction" : `${e.count} transactions`}</span>
                  {e.collected > 0 && <span>Collected {formatPeso(e.collected)}</span>}
                </p>
                <div className="flex gap-2">
                  <Link href={`/admin/events/${e.id}`} className={buttonClass.small}>
                    <RiEditLine aria-hidden className="size-4" />
                    Edit
                  </Link>
                  <DeleteEventButton id={e.id} name={e.name} count={e.count} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="add-event" className="rounded-lg bg-surface p-4 ring-1 ring-line sm:p-5">
        <h2 id="add-event" className="mb-4 font-semibold [font-stretch:110%]">
          Add an event
        </h2>
        <EventForm
          maxDate={maxDate}
          defaults={{ name: "", heldOn: today, endsOn: "", description: "" }}
        />
      </section>
    </div>
  )
}

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}
