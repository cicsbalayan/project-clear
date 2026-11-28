"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"

const TABS = [
  { href: "/", label: "Overview", match: (p: string) => p === "/" },
  { href: "/events", label: "Events", match: (p: string) => p.startsWith("/events") },
]

/** Overview / Events. Carries the chosen academic year and semester across tabs. */
export function PublicTabs() {
  const params = useSearchParams()
  const keep = new URLSearchParams()
  for (const key of ["year", "term"]) {
    const v = params.get(key)
    if (v) keep.set(key, v)
  }
  const query = keep.toString()
  return <PublicTabsLinks pathname={usePathname()} query={query ? `?${query}` : ""} />
}

export function PublicTabsLinks({ pathname, query }: { pathname: string | null; query: string }) {
  return (
    <nav aria-label="Sections" className="flex gap-1 px-2 sm:px-4 lg:px-0">
      {TABS.map((t) => {
        const active = pathname ? t.match(pathname) : false
        return (
          <Link
            key={t.href}
            href={`${t.href}${query}`}
            aria-current={active ? "page" : undefined}
            className={`border-b-2 px-3 py-2.5 text-sm font-medium transition-colors lg:py-5 ${
              active ? "border-[#5ce1ff] text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        )
      })}
    </nav>
  )
}
