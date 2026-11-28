"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { authClient } from "@/lib/auth-client"
import { Field, inputClass } from "@/components/admin/fields"

export function LoginForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setPending(true)
    setError(null)
    const { error } = await authClient.signIn.email({
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    })
    if (error) {
      setPending(false)
      setError(
        error.status === 429
          ? "Too many attempts. Wait a minute, then try again."
          : error.status === 401 || error.status === 400
            ? "That email and password don't match an admin account."
            : "Couldn't sign in right now. Check your connection and try again."
      )
      return
    }
    router.replace("/admin")
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
      {error && (
        <p role="alert" className="rounded-md bg-surface px-3 py-2.5 text-sm text-danger ring-1 ring-line">
          {error}
        </p>
      )}
      <Field label="Email">
        <input name="email" type="email" autoComplete="username" required className={inputClass} />
      </Field>
      <Field label="Password">
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </Field>
      <button
        type="submit"
        disabled={pending}
        className="mt-2 h-12 rounded-md bg-cobalt font-semibold text-on-cobalt transition-opacity disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  )
}
