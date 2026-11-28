import { formatPeso } from "@/lib/ledger"
import { TERM_LABEL, ayLabel, formatDate, type Term } from "@/lib/terms"

type Summary = {
  opening: number
  collected: number
  spent: number
  closing: number
  count: number
  lastUpdated: string | null
}

type Props = {
  year: number
  term: Term | "all"
  range: { from: string; to: string }
  summary: Summary
}

function Line({
  label,
  value,
  sign,
  strong,
}: {
  label: string
  value: number
  sign?: "+" | "−"
  strong?: boolean
}) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? "text-lg font-semibold" : ""}`}>
      <dt className={strong ? "" : "text-ink-2"}>{label}</dt>
      <dd className="type-amount">
        {sign && <span className="mr-1 text-muted">{sign}</span>}
        {formatPeso(value)}
      </dd>
    </div>
  )
}

/** The period's statement, styled as a receipt with a torn edge. */
export function Statement({ year, term, range, summary }: Props) {
  const available = summary.opening + summary.collected
  const share = available > 0 ? Math.min(summary.spent / available, 1) : 0
  const deficit = summary.closing < 0
  const period = term === "all" ? `Whole ${ayLabel(year)}` : `${TERM_LABEL[term]}, ${ayLabel(year)}`

  return (
    <section
      aria-labelledby="statement-title"
      className="receipt-edge rounded-t-lg bg-surface px-5 pt-5 shadow-[0_1px_0_var(--line),0_12px_32px_-18px_rgb(14_20_48/0.35)] sm:px-6 sm:pt-6"
    >
      <h2 id="statement-title" className="type-title">
        {period}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {formatDate(range.from, "long")} to {formatDate(range.to, "long")}
      </p>

      <dl className="mt-5 flex flex-col gap-2.5 border-t border-dashed border-line-strong pt-4">
        <Line label="Carried over" value={summary.opening} />
        <Line label="Collected" value={summary.collected} sign="+" />
        <Line label="Spent" value={summary.spent} sign="−" />
        <div className="mt-1 border-t border-dashed border-line-strong pt-3">
          <Line label={deficit ? "Deficit" : "Balance"} value={Math.abs(summary.closing)} strong />
        </div>
      </dl>

      {available > 0 && (
        <div className="mt-5">
          <div
            role="img"
            aria-label={`${Math.round(share * 100)} percent of available funds spent`}
            className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line"
          >
            <span className="h-full rounded-full bg-out" style={{ width: `${share * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-ink-2">
            <span className="type-amount font-semibold">{Math.round(share * 100)}%</span> of the{" "}
            <span className="type-amount">{formatPeso(available)}</span> available was spent.
          </p>
        </div>
      )}

      {deficit && (
        <p className="mt-3 rounded-md bg-surface-2 px-3 py-2 text-sm text-danger ring-1 ring-line">
          Spending is ahead of collections by {formatPeso(Math.abs(summary.closing))} for this period.
        </p>
      )}

      <p className="mt-5 text-sm text-muted">
        {summary.count === 1 ? "1 transaction" : `${summary.count} transactions`}
        {summary.lastUpdated && (
          <> recorded. Last change on {formatDate(summary.lastUpdated.slice(0, 10), "long")}.</>
        )}
      </p>
    </section>
  )
}
