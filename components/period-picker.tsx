"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTransition } from "react"

import { TERMS, TERM_MONTHS, TERM_SHORT, ayLabel, type Term } from "@/lib/terms"

type Props = {
  basePath: string
  years: number[]
  year: number
  term: Term | "all"
  /** Admin needs a specific semester to add to; the public view also offers the whole year. */
  allowAll?: boolean
}

export function PeriodPicker({ basePath, years, year, term, allowAll = true }: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const href = (y: number, t: Term | "all") => `${basePath}?year=${y}&term=${t}`
  const options: (Term | "all")[] = allowAll ? ["all", ...TERMS] : [...TERMS]

  return (
    <div className="flex flex-col gap-3" aria-busy={pending}>
      <label className="flex items-center gap-3">
        <span className="text-sm text-muted">Academic year</span>
        <select
          value={year}
          onChange={(e) =>
            startTransition(() => router.push(href(Number(e.target.value), term), { scroll: false }))
          }
          className="h-11 flex-1 rounded-md border border-line-strong bg-surface px-3 font-medium sm:flex-none"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {ayLabel(y)}
            </option>
          ))}
        </select>
      </label>

      <nav
        aria-label="Semester"
        className="grid gap-1 rounded-lg bg-surface-2 p-1 ring-1 ring-line"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((t) => {
          const active = t === term
          return (
            <Link
              key={t}
              href={href(year, t)}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 flex-col items-center justify-center rounded-md px-1 py-1.5 text-center leading-tight transition-colors ${
                active ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"
              }`}
            >
              <span className="text-sm font-semibold">{t === "all" ? "Whole year" : TERM_SHORT[t]}</span>
              <span className="text-[11px] text-muted">{t === "all" ? "Aug – Jul" : TERM_MONTHS[t]}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
