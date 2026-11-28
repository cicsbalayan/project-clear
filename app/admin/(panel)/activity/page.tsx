import { Suspense } from "react"

import { formatPeso } from "@/lib/ledger"
import { recentActivity } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import { formatDate } from "@/lib/terms"

export default function ActivityPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="type-title">Activity</h1>
      <p className="mt-2 text-pretty text-muted">
        Every change to the ledger and to admin accounts, newest first. Entries can&apos;t be
        edited or removed.
      </p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
        <ActivityList />
      </Suspense>
    </div>
  )
}

const WHEN = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

const FIELD_LABEL: Record<string, string> = {
  name: "Name",
  heldOn: "Starts on",
  endsOn: "Ends on",
  eventName: "Event",
  occurredOn: "Date",
  kind: "Type",
  category: "Category",
  description: "Description",
  amountCentavos: "Amount",
  counterparty: "Paid to / from",
  reference: "Reference",
  receiptUrl: "Receipt link",
}

function show(key: string, value: unknown) {
  if (value === null || value === undefined || value === "") return "none"
  if (key === "amountCentavos") return formatPeso(Number(value))
  if (key === "occurredOn" || key === "heldOn" || key === "endsOn") return formatDate(String(value))
  return String(value)
}

/** Which fields an edit changed, as "Amount: ₱1,000.00 → ₱1,200.00". */
function changes(before: unknown, after: unknown) {
  if (!before || !after || typeof before !== "object" || typeof after !== "object") return []
  const b = before as Record<string, unknown>
  const a = after as Record<string, unknown>
  return Object.keys(FIELD_LABEL)
    .filter((k) => String(b[k] ?? "") !== String(a[k] ?? ""))
    .map((k) => ({ label: FIELD_LABEL[k], from: show(k, b[k]), to: show(k, a[k]) }))
}

async function ActivityList() {
  await requireAdmin()
  const entries = await recentActivity(200)

  if (entries.length === 0) {
    return <p className="mt-6 rounded-lg bg-surface px-4 py-10 text-center text-muted ring-1 ring-line">No activity yet.</p>
  }

  return (
    <ol className="mt-6 divide-y divide-line overflow-hidden rounded-lg bg-surface ring-1 ring-line">
      {entries.map((e) => {
        const diff = e.action === "update" || e.action === "update_event" ? changes(e.before, e.after) : []
        return (
          <li key={e.id} className="px-4 py-3.5">
            <p className="text-pretty">{e.summary}</p>
            <p className="mt-0.5 text-sm text-muted">
              {e.actorName}, <time dateTime={e.createdAt.toISOString()}>{WHEN.format(e.createdAt)}</time>
            </p>
            {diff.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1 rounded-md bg-surface-2 px-3 py-2 text-sm ring-1 ring-line">
                {diff.map((d) => (
                  <li key={d.label} className="text-ink-2">
                    <span className="text-muted">{d.label}:</span> {d.from} <span aria-label="changed to">→</span> {d.to}
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
