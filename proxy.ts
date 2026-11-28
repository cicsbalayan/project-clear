import { NextResponse, type NextRequest } from "next/server"
import { getSessionCookie } from "better-auth/cookies"

/**
 * Fast redirect for signed-out visitors. This only checks that a session
 * cookie exists; every admin page and action still verifies the session
 * and role against the database (lib/session.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname === "/admin/login") return NextResponse.next()

  if (!getSessionCookie(request)) {
    const url = new URL("/admin/login", request.url)
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/admin/:path*"],
}
