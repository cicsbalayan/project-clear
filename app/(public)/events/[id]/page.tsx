import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { RiArrowLeftLine } from "@remixicon/react"
import { z } from "zod"

import { ChainData } from "@/components/chain/chain-data"
import { ChainSection, SectionTitle } from "@/components/chain/chain-section"
import { CategoryBars } from "@/components/charts"
import { LedgerList } from "@/components/ledger-list"
import { toBlocks, type ChainScene, type ChainShot } from "@/lib/chain"
import { formatPeso } from "@/lib/ledger"
import { eventDetail } from "@/lib/queries"
import { TERM_LABEL, ayLabel, formatDate } from "@/lib/terms"

const SHOTS: ChainShot[] = [
  { id: "event", label: "Event", shotName: "Newest block", focus: "head", highlight: "all" },
  { id: "event-spending", label: "Spending", shotName: "Expense blocks", focus: "outflow", highlight: "expense" },
  { id: "event-ledger", label: "Transactions", shotName: "First block", focus: "genesis", highlight: "all" },
]

export default function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <Suspense fallback={<section className="min-h-svh" />}>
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

  const scene: ChainScene = {
    key: `event-${e.id}-${e.count}-${e.spent}-${e.collected}`,
    blocks: toBlocks(items, { id: `genesis-${e.id}`, date: e.heldOn, amount: 0, label: e.name }),
    genesisLabel: e.name,
    headLabel: net >= 0 ? "Net cost" : "Surplus",
    headValue: Math.abs(net),
    shots: SHOTS,
  }

  return (
    <>
      <ChainData scene={scene} />

      <ChainSection id="event">
        <Link href={`/events?${back}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <RiArrowLeftLine aria-hidden className="size-4" />
          All events
        </Link>
        <h1 id="event-title" className="type-title mt-3 text-balance">
          {e.name}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {formatDate(e.heldOn, "long")}
          {e.endsOn && e.endsOn !== e.heldOn ? ` to ${formatDate(e.endsOn, "long")}` : ""}, {TERM_LABEL[e.term].toLowerCase()} of{" "}
          {ayLabel(e.academicYear)}
        </p>
        {e.description && <p className="mt-3 text-pretty text-ink-2">{e.description}</p>}
        <dl className="mt-5 flex flex-col gap-2.5 border-t border-dashed border-line-strong pt-4">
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
        <p className="mt-4 text-sm text-muted">
          {e.count === 1 ? "1 transaction" : `${e.count} transactions`} tagged with this event.
        </p>
      </ChainSection>

      <ChainSection id="event-spending">
        <SectionTitle id="event-spending">Where the money went</SectionTitle>
        <CategoryBars
          kind="expense"
          rows={categories.filter((c) => c.kind === "expense")}
          emptyText="Nothing has been spent on this event yet."
        />
        {categories.some((c) => c.kind === "collection") && (
          <>
            <h3 className="mt-8 mb-4 font-semibold [font-stretch:108%]">Collected for this event</h3>
            <CategoryBars kind="collection" rows={categories.filter((c) => c.kind === "collection")} emptyText="" />
          </>
        )}
      </ChainSection>

      <ChainSection id="event-ledger" wide>
        <SectionTitle id="event-ledger">Transactions</SectionTitle>
        <LedgerList items={items} showEvent={false} emptyText="No transactions are tagged with this event yet." />
      </ChainSection>
    </>
  )
}
