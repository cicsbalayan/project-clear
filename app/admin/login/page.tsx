import type { Metadata } from "next"

import { LoginForm } from "./login-form"
import { Wordmark } from "@/components/site-chrome"

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } }

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center px-4 py-10">
      <Wordmark />
      <h1 className="type-title mt-8">Sign in to manage the ledger</h1>
      <p className="mt-2 text-sm text-pretty text-muted">
        For CICS Student Council officers with an admin account. The public ledger needs no
        sign-in.
      </p>
      <LoginForm />
    </main>
  )
}
