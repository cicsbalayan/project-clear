import { Suspense } from "react"

import { AdminNav, AdminNavLinks } from "@/components/admin/admin-nav"
import { Wordmark } from "@/components/site-chrome"
import { signOut } from "@/app/admin/actions"
import { getAdmin } from "@/lib/session"

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-svh">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Wordmark admin />
          <Suspense fallback={null}>
            <Account />
          </Suspense>
        </div>
        <Suspense fallback={<AdminNavLinks pathname={null} />}>
          <AdminNav />
        </Suspense>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  )
}

async function Account() {
  const session = await getAdmin()
  if (!session) return null
  return (
    <form action={signOut} className="flex shrink-0 items-center gap-3">
      <span className="hidden text-sm text-muted sm:inline">{session.user.name}</span>
      <button type="submit" className="rounded-md px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
        Sign out
      </button>
    </form>
  )
}
