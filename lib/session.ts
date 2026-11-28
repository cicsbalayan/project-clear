import "server-only"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { auth } from "@/lib/auth"

/** The signed-in admin, or null. Checks the database, not just the cookie. */
export async function getAdmin() {
  // Wait for a real request. Without this, Partial Prefetching starts the
  // session query during a prerender and then aborts it.
  await connection()
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null
  if (session.user.role !== "admin" || session.user.banned) return null
  return session
}

/** Use at the top of every admin page and server action. */
export async function requireAdmin() {
  const session = await getAdmin()
  if (!session) redirect("/admin/login")
  return session
}
