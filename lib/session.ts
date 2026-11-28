import "server-only"

import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

/** The signed-in admin, or null. Checks the database, not just the cookie. */
export async function getAdmin() {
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
