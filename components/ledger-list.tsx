"use client"

import { useDeferredValue, useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { RiExternalLinkLine, RiSearchLine } from "@remixicon/react"

import { KIND_LABEL, formatPeso, type Kind } from "@/lib/ledger"
import { formatDate } from "@/lib/terms"

export type LedgerItem = {
  id: string
  occurredOn: string
  kind: Kind
  category: string
  description: string
  amountCentavos: number
  counterparty: string | null
  reference: string | null
  receiptUrl: string | null
  eventId: string | null
  eventName: string | null
}

type Filter = "all" | Kind

export function LedgerList({
  items,
  emptyText,
  actions,
  eventBase = "/events",
  showEvent = true,
}: {
  items: LedgerItem[]
  emptyText: string
  /** Where event names link to: the public event page, or the admin editor. */
  eventBase?: string
  /** Off on an event's own page, where every row is the same event. */
  showEvent?: boolean
  /** Admin-only controls for each row, keyed by transaction id. */
  actions?: Record<string, ReactNode>
}) {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const q = useDeferredValue(query.trim().toLowerCase())

  const shown = useMemo(
    () =>
      items.filter((t) => {
        if (filter !== "all" && t.kind !== filter) return false
        if (!q) return true
        return [t.description, t.category, t.counterparty, t.reference, t.eventName]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q))
      }),
    [items, filter, q]
  )

  if (items.length === 0) {
    return <p className="rounded-md bg-surface px-4 py-10 text-center text-muted ring-1 ring-line">{emptyText}</p>
  }

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "collection", label: "Collections" },
    { value: "expense", label: "Expenses" },
  ]

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search transactions</span>
          <RiSearchLine aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search description, event, payee or OR number"
            className="h-11 w-full rounded-md border border-line-strong bg-surface pr-3 pl-9 placeholder:text-muted"
          />
        </label>
        <div role="group" aria-label="Show" className="flex gap-1">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={`h-11 flex-1 rounded-md px-3 text-sm font-medium ring-1 transition-colors sm:flex-none ${
                filter === f.value
                  ? "bg-ink text-paper ring-ink"
                  : "bg-surface text-ink-2 ring-line-strong hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-3 text-sm text-muted" aria-live="polite">
        Showing {shown.length} of {items.length}
      </p>

      {shown.length === 0 ? (
        <p className="mt-3 rounded-md bg-surface px-4 py-8 text-center text-muted ring-1 ring-line">
          No transactions match. Clear the search or pick a different filter.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-lg bg-surface ring-1 ring-line">
          {shown.map((t) => (
            <LedgerRow
              key={t.id}
              item={t}
              actions={actions?.[t.id]}
              eventHref={showEvent && t.eventId ? `${eventBase}/${t.eventId}` : null}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function LedgerRow({
  item: t,
  actions,
  eventHref,
}: {
  item: LedgerItem
  actions?: ReactNode
  eventHref: string | null
}) {
  const isIn = t.kind === "collection"
  return (
    <li className="relative grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3.5 pr-4 pl-5 md:grid-cols-[6.5rem_1fr_auto] md:items-baseline">
      {/* Kind marker: colour plus the written kind, never colour alone. */}
      <span aria-hidden className={`absolute top-3.5 bottom-3.5 left-0 w-1 rounded-r-full ${isIn ? "bg-in" : "bg-out"}`} />

      <time dateTime={t.occurredOn} className="col-span-2 text-xs text-muted md:col-span-1 md:text-sm">
        {formatDate(t.occurredOn)}
      </time>

      <div className="min-w-0">
        <p className="font-medium text-pretty">{t.description}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted">
          <span>{KIND_LABEL[t.kind]}, {t.category.toLowerCase()}</span>
          {eventHref && t.eventName && (
            <span>
              For{" "}
              <Link href={eventHref} className="text-cobalt-ink hover:underline">
                {t.eventName}
              </Link>
            </span>
          )}
          {t.counterparty && <span>{isIn ? "From" : "To"} {t.counterparty}</span>}
          {t.reference && <span>Ref. {t.reference}</span>}
          {t.receiptUrl && (
            <a
              href={t.receiptUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-cobalt-ink hover:underline"
            >
              Receipt
              <RiExternalLinkLine aria-hidden className="size-3.5" />
            </a>
          )}
        </p>
        {actions && <div className="mt-2 flex gap-2">{actions}</div>}
      </div>

      <p className="type-amount self-start text-right font-semibold md:self-baseline">
        <span className="sr-only">{isIn ? "Collected" : "Spent"} </span>
        <span aria-hidden className="mr-0.5 text-muted">
          {isIn ? "+" : "−"}
        </span>
        {formatPeso(t.amountCentavos)}
      </p>
    </li>
  )
}
