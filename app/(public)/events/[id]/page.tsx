import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { RiArrowLeftLine } from "@remixicon/react"
import { z } from "zod"

import { CategoryBars } from "@/components/charts"
import { LedgerList } from "@/components/ledger-list"
import { formatPeso } from "@/lib/ledger"
import { eventDetail } from "@/lib/queries"
import { TERM_LABEL, ayLabel, formatDate } from "@/lib/terms"

export default function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <Suspense fallback={<div className="mt-10 h-96 animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
      <EventView params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function EventView({
  params,
  searchParams,
}: {
  params: PageProps<"/events/[id]">["params"]
  searchParams: PageProps<"/events/[id]">["searchParams"]
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  await connection()
  if (!z.uuid().safeParse(id).success) notFound()

  const detail = await eventDetail(id)
  if (!detail) notFound()
  const { event: e, categories, items } = detail

  const back = new URLSearchParams()
  back.set("year", String(typeof sp.year === "string" ? sp.year : e.academicYear))
  back.set("term", typeof sp.term === "string" ? sp.term : "all")
  const net = e.spent - e.collected

  return (
    <div className="pt-6 sm:pt-10">
      <Link href={`/events?${back}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <RiArrowLeftLine aria-hidden className="size-4" />
        All events
      </Link>

      <div className="mt-4 max-w-2xl">
        <h1 className="type-display text-balance">{e.name}</h1>
        <p className="mt-2 text-ink-2">
          {formatDate(e.heldOn, "long")}
          {e.endsOn && e.endsOn !== e.heldOn ? ` to ${formatDate(e.endsOn, "long")}` : ""}, {TERM_LABEL[e.term].toLowerCase()} of{" "}
          {ayLabel(e.academicYear)}
        </p>
        {e.description && <p className="mt-3 text-pretty text-ink-2">{e.description}</p>}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[22rem_1fr] lg:items-start lg:gap-10">
        <section
          aria-labelledby="event-totals"
          className="receipt-edge rounded-t-lg bg-surface px-5 pt-5 shadow-[0_1px_0_var(--line),0_12px_32px_-18px_rgb(14_20_48/0.35)] sm:px-6 sm:pt-6 lg:sticky lg:top-6"
        >
          <h2 id="event-totals" className="type-title">
            Event totals
          </h2>
          <dl className="mt-4 flex flex-col gap-2.5 border-t border-dashed border-line-strong pt-4">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-2">Spent</dt>
              <dd className="type-amount">{formatPeso(e.spent)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-2">Collected for it</dt>
              <dd className="type-amount">{formatPeso(e.collected)}</dd>
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-dashed border-line-strong pt-3 text-lg font-semibold">
              <dt>{net >= 0 ? "Net cost" : "Surplus"}</dt>
              <dd className="type-amount">{formatPeso(Math.abs(net))}</dd>
            </div>
          </dl>
          <p className="mt-5 text-sm text-muted">
            {e.count === 1 ? "1 transaction" : `${e.count} transactions`} tagged with this event.
          </p>
        </section>

        <div className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="event-spending">
            <h2 id="event-spending" className="type-title mb-4">
              Where the money went
            </h2>
            <CategoryBars
              kind="expense"
              rows={categories.filter((c) => c.kind === "expense")}
              emptyText="Nothing has been spent on this event yet."
            />
          </section>
          {categories.some((c) => c.kind === "collection") && (
            <section aria-labelledby="event-sources">
              <h2 id="event-sources" className="type-title mb-4">
                Collected for this event
              </h2>
              <CategoryBars
                kind="collection"
                rows={categories.filter((c) => c.kind === "collection")}
                emptyText=""
              />
            </section>
          )}
          <section aria-labelledby="event-ledger">
            <h2 id="event-ledger" className="type-title mb-4">
              Transactions
            </h2>
            <LedgerList
              items={items}
              showEvent={false}
              emptyText="No transactions are tagged with this event yet."
            />
          </section>
        </div>
      </div>
    </div>
  )
}
