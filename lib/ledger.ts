/** Transaction kinds, categories and money formatting. */

export const KINDS = ["collection", "expense"] as const
export type Kind = (typeof KINDS)[number]

export const KIND_LABEL: Record<Kind, string> = {
  collection: "Collection",
  expense: "Expense",
}

export const CATEGORIES: Record<Kind, readonly string[]> = {
  collection: [
    "Membership fees",
    "Event registration",
    "Sponsorship",
    "Donation",
    "Fundraising",
    "Other income",
  ],
  expense: [
    "Events and activities",
    "Food and refreshments",
    "Supplies and materials",
    "Printing and publicity",
    "Transportation",
    "Equipment",
    "Prizes and awards",
    "Services",
    "Other expense",
  ],
}

/** Collections in this category can name the students who paid. */
export const MEMBERSHIP_CATEGORY = "Membership fees"

export function isCategory(kind: Kind, category: string) {
  return CATEGORIES[kind].includes(category)
}

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
})

const pesoCompact = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

/** Amounts are stored as whole centavos to avoid float rounding. */
export function formatPeso(centavos: number) {
  return peso.format(centavos / 100)
}

export function formatPesoCompact(centavos: number) {
  return pesoCompact.format(centavos / 100)
}

/** "1,234.50" or "1234.5" → 123450. Returns null if not a valid amount. */
export function parsePesos(input: string) {
  const clean = input.replace(/[₱,\s]/g, "")
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null
  const [whole, frac = ""] = clean.split(".")
  const centavos = Number(whole) * 100 + Number(frac.padEnd(2, "0"))
  return Number.isSafeInteger(centavos) ? centavos : null
}

export function centavosToInput(centavos: number) {
  return (centavos / 100).toFixed(2)
}
