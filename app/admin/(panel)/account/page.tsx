import { Suspense } from "react"

import { ChangePasswordForm } from "@/components/admin/change-password-form"
import { Flash } from "@/components/admin/fields"
import { requireAdmin } from "@/lib/session"

export default function AccountPage({ searchParams }: PageProps<"/admin/account">) {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="type-title">Your account</h1>
      <Suspense fallback={<div className="mt-6 h-80 animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Account({ searchParams }: { searchParams: PageProps<"/admin/account">["searchParams"] }) {
  const session = await requireAdmin()
  const sp = await searchParams
  return (
    <div className="mt-2 flex flex-col gap-6">
      <p className="text-muted">
        Signed in as {session.user.name}, {session.user.email}
      </p>
      {sp.changed && <Flash>Password changed. Your other devices were signed out.</Flash>}
      <section aria-labelledby="password-title" className="rounded-lg bg-surface p-4 ring-1 ring-line sm:p-5">
        <h2 id="password-title" className="font-semibold [font-stretch:110%]">
          Change password
        </h2>
        <p className="mt-1 text-sm text-muted">
          Replace the temporary password you were given. This signs you out on other devices.
        </p>
        <ChangePasswordForm />
      </section>
    </div>
  )
}
