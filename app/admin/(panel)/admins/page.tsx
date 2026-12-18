import { Suspense } from "react"

import { AddAdminForm } from "@/components/admin/add-admin-form"
import { RemoveAdminButton } from "@/components/admin/remove-admin-button"
import { Flash } from "@/components/admin/fields"
import { listAdmins } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import { formatDate } from "@/lib/terms"

export default function AdminsPage({ searchParams }: PageProps<"/admin/admins">) {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
      <section>
        <h1 className="type-title">Admins</h1>
        <p className="mt-2 max-w-xl text-pretty text-muted">
          Admins can add, edit and delete transactions and manage other admins. Give access only
          to officers who handle the council&apos;s funds.
        </p>
        <p className="mt-2 max-w-xl text-sm text-pretty text-muted">
          C.L.E.A.R shares its accounts with the CICS Membership console. Console admins can always
          sign in here with their console email and password; add or remove them in the console.
        </p>
        <Suspense fallback={<div className="mt-6 h-48 animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
          <AdminList searchParams={searchParams} />
        </Suspense>
      </section>
      <section aria-labelledby="add-admin" className="rounded-lg bg-surface p-4 ring-1 ring-line sm:p-5">
        <h2 id="add-admin" className="font-semibold [font-stretch:110%]">
          Add an admin
        </h2>
        <p className="mt-1 text-sm text-pretty text-muted">
          Set a temporary password and share it with them in person or by private message. If the
          email already has a CICS Membership account, it gets ledger access and keeps its own
          password.
        </p>
        <AddAdminForm />
      </section>
    </div>
  )
}

async function AdminList({ searchParams }: { searchParams: PageProps<"/admin/admins">["searchParams"] }) {
  const session = await requireAdmin()
  const sp = await searchParams
  const admins = await listAdmins()

  return (
    <div className="mt-6 flex flex-col gap-4">
      {sp.added === "existing" && (
        <Flash>Access given. They sign in with their CICS Membership password.</Flash>
      )}
      {sp.added && sp.added !== "existing" && <Flash>Admin added. They can sign in now.</Flash>}
      {sp.removed && <Flash>Admin removed. They&apos;ve been signed out.</Flash>}
      <ul className="divide-y divide-line overflow-hidden rounded-lg bg-surface ring-1 ring-line">
        {admins.map((a) => {
          const you = a.id === session.user.id
          return (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <p className="font-medium">
                  {a.name}
                  {you && <span className="ml-2 rounded-sm bg-surface-2 px-1.5 py-0.5 text-xs text-muted ring-1 ring-line">You</span>}
                  {a.role === "admin" && (
                    <span className="ml-2 rounded-sm bg-surface-2 px-1.5 py-0.5 text-xs text-muted ring-1 ring-line">
                      Console admin
                    </span>
                  )}
                </p>
                <p className="truncate text-sm text-muted">{a.email}</p>
                <p className="text-xs text-muted">Added {formatDate(a.createdAt.toISOString().slice(0, 10), "long")}</p>
              </div>
              {!you && a.role === "ledger" && <RemoveAdminButton userId={a.id} name={a.name} />}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
