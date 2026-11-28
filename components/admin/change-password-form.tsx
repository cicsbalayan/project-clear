"use client"

import { useActionState } from "react"

import { changePassword, type FormState } from "@/app/admin/actions"
import { Field, buttonClass, inputClass } from "./fields"

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {})
  return (
    <form action={action} className="mt-4 flex flex-col gap-4">
      {state.error && (
        <p role="alert" className="rounded-md bg-surface-2 px-3 py-2.5 text-sm text-danger ring-1 ring-line">
          {state.error}
        </p>
      )}
      <Field label="Current password">
        <input name="currentPassword" type="password" required autoComplete="current-password" className={inputClass} />
      </Field>
      <Field label="New password" hint="At least 10 characters.">
        <input name="newPassword" type="password" required minLength={10} autoComplete="new-password" className={inputClass} />
      </Field>
      <Field label="Repeat new password">
        <input name="confirmPassword" type="password" required minLength={10} autoComplete="new-password" className={inputClass} />
      </Field>
      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  )
}
