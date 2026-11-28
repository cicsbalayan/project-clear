/**
 * Academic calendar. Everything is derived from a date, so academic
 * years never have to be created by hand:
 *
 *   First semester   Aug 1 – Dec 31   of the start year
 *   Second semester  Jan 1 – May 31   of the following year
 *   Summer class     Jun 1 – Jul 31   of the following year
 *
 * Example: 2025-09-14 → A.Y. 2025–2026, First semester.
 *          2026-06-20 → A.Y. 2025–2026, Summer class.
 *
 * The database computes the same thing in generated columns
 * (db/schema.ts); keep the two in sync.
 */

export const TERMS = ["first", "second", "summer"] as const
export type Term = (typeof TERMS)[number]

export const TERM_LABEL: Record<Term, string> = {
  first: "First semester",
  second: "Second semester",
  summer: "Summer class",
}

export const TERM_SHORT: Record<Term, string> = {
  first: "1st sem",
  second: "2nd sem",
  summer: "Summer",
}

export const TERM_MONTHS: Record<Term, string> = {
  first: "Aug – Dec",
  second: "Jan – May",
  summer: "Jun – Jul",
}

/** Earliest date the ledger accepts. CICS Balayan opened in 2010. */
export const FIRST_ACADEMIC_YEAR = 2010

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function isIsoDate(value: string) {
  const m = ISO_DATE.exec(value)
  if (!m) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

function parts(date: string) {
  const m = ISO_DATE.exec(date)
  if (!m) throw new Error(`Not an ISO date: ${date}`)
  return { year: Number(m[1]), month: Number(m[2]) }
}

/** Start year of the academic year a date belongs to. */
export function academicYearOf(date: string) {
  const { year, month } = parts(date)
  return month >= 8 ? year : year - 1
}

export function termOf(date: string): Term {
  const { month } = parts(date)
  if (month >= 8) return "first"
  if (month <= 5) return "second"
  return "summer"
}

export function termRange(startYear: number, term: Term) {
  switch (term) {
    case "first":
      return { from: `${startYear}-08-01`, to: `${startYear}-12-31` }
    case "second":
      return { from: `${startYear + 1}-01-01`, to: `${startYear + 1}-05-31` }
    case "summer":
      return { from: `${startYear + 1}-06-01`, to: `${startYear + 1}-07-31` }
  }
}

export function yearRange(startYear: number) {
  return { from: `${startYear}-08-01`, to: `${startYear + 1}-07-31` }
}

export function ayLabel(startYear: number) {
  return `A.Y. ${startYear}–${startYear + 1}`
}

/** Today in the Philippines, as YYYY-MM-DD. */
export function todayInManila(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

export function currentAcademicYear(now = new Date()) {
  return academicYearOf(todayInManila(now))
}

/**
 * Academic years to offer, newest first: from the oldest year that has
 * transactions (or the current one) up to the current one.
 */
export function academicYears(oldestWithData: number | null, now = new Date()) {
  const current = currentAcademicYear(now)
  const oldest = Math.min(oldestWithData ?? current, current)
  const years: number[] = []
  for (let y = current; y >= oldest; y--) years.push(y)
  return years
}

export function parseYear(value: string | undefined, fallback: number) {
  const n = Number(value)
  return Number.isInteger(n) && n >= FIRST_ACADEMIC_YEAR && n <= 2100 ? n : fallback
}

export function parseTerm(value: string | undefined): Term | "all" {
  return (TERMS as readonly string[]).includes(value ?? "") ? (value as Term) : "all"
}

export function formatDate(date: string, style: "short" | "long" = "short") {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "UTC",
    month: style === "short" ? "short" : "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00Z`))
}
