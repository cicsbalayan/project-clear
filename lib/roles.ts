/*
 * C.L.E.A.R shares its user table with the CICS membership app. Two roles
 * can manage the ledger:
 *
 * - "admin": a CICS Membership console admin. Managed in that console;
 *   C.L.E.A.R lists them but can't remove them.
 * - "ledger": a ledger-only officer, added and removed on /admin/admins.
 *   Can't open the membership console.
 *
 * Every other account (students) can sign in nowhere here.
 */
export const LEDGER_ROLES = ["admin", "ledger"] as const

export type LedgerRole = (typeof LEDGER_ROLES)[number]

export function isLedgerRole(role: string | null | undefined): role is LedgerRole {
  return role === "admin" || role === "ledger"
}
