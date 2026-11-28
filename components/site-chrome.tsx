import Image from "next/image"
import Link from "next/link"

export const CICS_SITE = "https://cics-main-page.vercel.app"
export const CICS_EMAIL = "cics.balayan@g.batstate-u.edu.ph"

export function Wordmark({ admin = false }: { admin?: boolean }) {
  return (
    <Link href={admin ? "/admin" : "/"} className="flex min-w-0 items-center gap-2.5 rounded-md">
      <Image src="/cics-logo.png" alt="" width={36} height={36} className="size-9 shrink-0" priority />
      <span className="min-w-0 leading-tight">
        <span className="block font-semibold [font-stretch:115%]">
          Project C.L.E.A.R{admin && <span className="font-normal text-muted"> admin</span>}
        </span>
        <span className="block truncate text-xs text-muted">CICS Student Council, BatStateU Balayan</span>
      </span>
    </Link>
  )
}

/** Public header. Admins reach the panel at /admin; it isn't linked here. */
export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
        <Wordmark />
      </div>
      {children}
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="relative border-t border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-8 pb-24 text-sm text-muted sm:px-6 md:flex-row md:justify-between lg:pb-28">
        <p className="max-w-xl text-pretty">
          Project C.L.E.A.R stands for Centralized Ledger for Educational Accountability and
          Reporting, the transparency initiative of the CICS Student Council.
        </p>
        <div className="flex flex-col gap-1 md:items-end">
          <a href={CICS_SITE} className="text-cobalt-ink hover:underline">
            CICS Balayan website
          </a>
          <a href={`mailto:${CICS_EMAIL}`} className="hover:underline">
            {CICS_EMAIL}
          </a>
        </div>
      </div>
    </footer>
  )
}
