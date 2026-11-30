/**
 * Payer SR codes on membership-fee collections. Shared by the admin form
 * (live count) and the server action (validation).
 */

/** BatStateU SR codes look like 23-12345. */
export const SR_CODE = /^\d{2}-\d{5}$/

/** Enough for a whole year level collected in one entry. */
export const MAX_PAYERS = 500

/** Splits pasted text (lines, commas, spaces or tabs from a spreadsheet) into tokens. */
export function splitPayers(input: string) {
  return input
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean)
}

/**
 * Turns the textarea into a clean, de-duplicated list, or explains the first
 * problem. An empty box is fine: the collection then shows on no one's
 * payment history.
 */
export function parsePayers(input: string): { codes: string[] } | { error: string } {
  const tokens = splitPayers(input)
  const bad = tokens.find((t) => !SR_CODE.test(t))
  if (bad) {
    return { error: `"${bad.slice(0, 20)}" isn't an SR code. Use the 23-12345 format, one per line.` }
  }
  const codes = [...new Set(tokens)]
  if (codes.length > MAX_PAYERS) {
    return { error: `List at most ${MAX_PAYERS} students per collection. Split it into a few entries.` }
  }
  return { codes }
}
