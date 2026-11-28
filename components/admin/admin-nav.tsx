"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { RiExternalLinkLine } from "@remixicon/react"

const LINKS = [
  { href: "/admin", label: "Ledger", match: (p: string) => p === "/admin" || p.startsWith("/admin/transactions") },
  { href: "/admin/events", label: "Events", match: (p: string) => p.startsWith("/admin/events") },
  { href: "/admin/admins", label: "Admins", match: (p: string) => p.startsWith("/admin/admins") },
  { href: "/admin/activity", label: "Activity", match: (p: string) => p.startsWith("/admin/activity") },
  { href: "/admin/account", label: "Account", match: (p: string) => p.startsWith("/admin/account") },
]

export function AdminNav() {
  return <AdminNavLinks pathname={usePathname()} />
}

/** Rendered without a pathname while the route resolves, so nothing is marked active. */
export function AdminNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Admin" className="scrollbar-none mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 sm:px-4">
      {LINKS.map((l) => {
        const active = pathname ? l.match(pathname) : false
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
              active ? "border-cobalt text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {l.label}
          </Link>
        )
      })}
      <Link
        href="/"
        className="ml-auto inline-flex shrink-0 items-center gap-1 px-3 py-3 text-sm text-muted hover:text-ink"
      >
        Public ledger
        <RiExternalLinkLine aria-hidden className="size-3.5" />
      </Link>
    </nav>
  )
}
