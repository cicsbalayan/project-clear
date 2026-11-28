import { formatPeso, formatPesoCompact, type Kind } from "@/lib/ledger"

/* ------------------------------------------------------------------ */
/* Category bars: one series per chart, so the title names it and no   */
/* legend is needed. Values are always printed (orange is < 3:1 on     */
/* white, so it never carries meaning alone).                          */
/* ------------------------------------------------------------------ */

type CategoryRow = { category: string; total: number; count: number }

export function CategoryBars({
  kind,
  rows,
  emptyText,
}: {
  kind: Kind
  rows: CategoryRow[]
  emptyText: string
}) {
  if (rows.length === 0) {
    return <p className="rounded-md bg-surface-2 px-4 py-6 text-center text-sm text-muted">{emptyText}</p>
  }
  const max = Math.max(...rows.map((r) => r.total))
  const sum = rows.reduce((a, r) => a + r.total, 0)
  const color = kind === "expense" ? "bg-out" : "bg-in"

  return (
    <ul className="flex flex-col gap-3.5">
      {rows.map((r) => {
        const pct = Math.round((r.total / sum) * 100)
        const tip = `${r.category}: ${formatPeso(r.total)}, ${pct}% of the total, ${r.count} ${r.count === 1 ? "transaction" : "transactions"}`
        return (
          <li key={r.category} className="group relative">
            <div
              tabIndex={0}
              aria-label={tip}
              className="rounded-sm outline-offset-4"
            >
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink-2">{r.category}</span>
                <span className="type-amount">
                  <span className="font-semibold text-ink">{formatPeso(r.total)}</span>
                  <span className="ml-2 text-muted">{pct}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-surface-2">
                <div
                  className={`h-full rounded-full ${color}`}
                  style={{ width: `${Math.max((r.total / max) * 100, 1.5)}%` }}
                />
              </div>
            </div>
            <Tip>{tip}</Tip>
          </li>
        )
      })}
    </ul>
  )
}

/* ------------------------------------------------------------------ */
/* Month by month: two series (in, out), grouped bars on one axis.     */
/* ------------------------------------------------------------------ */

type MonthRow = { month: string; collected: number; spent: number }

const MONTH = new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "UTC" })
const MONTH_LONG = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric", timeZone: "UTC" })

/** Every month between from and to, so empty months still show. */
function monthsBetween(from: string, to: string) {
  const out: string[] = []
  let y = Number(from.slice(0, 4))
  let m = Number(from.slice(5, 7))
  const endY = Number(to.slice(0, 4))
  const endM = Number(to.slice(5, 7))
  while (y < endY || (y === endY && m <= endM)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`)
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return out
}

export function MonthChart({ rows, range }: { rows: MonthRow[]; range: { from: string; to: string } }) {
  const byMonth = new Map(rows.map((r) => [r.month, r]))
  const months = monthsBetween(range.from, range.to).map(
    (month) => byMonth.get(month) ?? { month, collected: 0, spent: 0 }
  )
  const max = Math.max(1, ...months.flatMap((m) => [m.collected, m.spent]))
  const ticks = [max, max / 2, 0]

  return (
    <figure>
      <figcaption className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-in" /> Collected
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-out" /> Spent
        </span>
      </figcaption>

      <div className="relative">
        {/* Recessive grid, labels on the left */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40">
          {ticks.map((t, i) => (
            <div
              key={i}
              className="absolute inset-x-0 flex items-center gap-2"
              style={{ top: `${(i / (ticks.length - 1)) * 100}%`, transform: "translateY(-50%)" }}
            >
              <span className="type-amount w-12 shrink-0 text-right text-[11px] text-muted">
                {formatPesoCompact(t)}
              </span>
              <span className={`h-px flex-1 ${i === ticks.length - 1 ? "bg-line-strong" : "bg-line"}`} />
            </div>
          ))}
        </div>

        <ol className="relative ml-14 flex h-40 items-end gap-1 sm:gap-2">
          {months.map((m, i) => {
            // Anchor tooltips inward near the edges so they never widen the page.
            const align = i < months.length / 3 ? "start" : i >= (months.length * 2) / 3 ? "end" : "center"
            const tip = `${MONTH_LONG.format(new Date(`${m.month}-01T00:00:00Z`))}: collected ${formatPeso(m.collected)}, spent ${formatPeso(m.spent)}`
            return (
              <li key={m.month} className="group relative flex h-full flex-1 items-end justify-center">
                <div
                  tabIndex={0}
                  aria-label={tip}
                  className="flex h-full w-full max-w-14 items-end justify-center gap-0.5 rounded-sm px-0.5 hover:bg-surface-2 focus-visible:bg-surface-2"
                >
                  <span
                    className="w-1/2 max-w-5 rounded-t-[4px] bg-in"
                    style={{ height: `${(m.collected / max) * 100}%`, minHeight: m.collected ? 2 : 0 }}
                  />
                  <span
                    className="w-1/2 max-w-5 rounded-t-[4px] bg-out"
                    style={{ height: `${(m.spent / max) * 100}%`, minHeight: m.spent ? 2 : 0 }}
                  />
                </div>
                <Tip above align={align}>
                  {tip}
                </Tip>
              </li>
            )
          })}
        </ol>
        <ol aria-hidden className="ml-14 mt-2 flex gap-1 sm:gap-2">
          {months.map((m) => (
            <li key={m.month} className="flex-1 text-center text-xs text-muted">
              {MONTH.format(new Date(`${m.month}-01T00:00:00Z`))}
            </li>
          ))}
        </ol>
      </div>
    </figure>
  )
}

const TIP_ALIGN = {
  start: "left-0",
  center: "left-1/2 -translate-x-1/2",
  end: "right-0",
} as const

/**
 * Hover and keyboard-focus tooltip, pure CSS. It is display:none until
 * shown, so it takes no layout space and can't cause sideways scrolling.
 */
function Tip({
  children,
  above,
  align = "center",
}: {
  children: React.ReactNode
  above?: boolean
  align?: keyof typeof TIP_ALIGN
}) {
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute z-10 hidden w-max max-w-64 rounded-md bg-ink px-2.5 py-1.5 text-xs text-paper shadow-lg group-focus-within:block group-hover:block ${TIP_ALIGN[align]} ${
        above ? "bottom-full mb-2" : "top-full mt-1"
      }`}
    >
      {children}
    </span>
  )
}
