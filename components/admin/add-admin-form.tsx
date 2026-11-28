"use client"

import { useActionState } from "react"

import { addAdmin, type FormState } from "@/app/admin/actions"
import { Field, buttonClass, inputClass } from "./fields"

export function AddAdminForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addAdmin, {})
  return (
    <form action={action} className="mt-4 flex flex-col gap-4" key={state.error ?? "fresh"}>
      {state.error && (
        <p role="alert" className="rounded-md bg-surface-2 px-3 py-2.5 text-sm text-danger ring-1 ring-line">
          {state.error}
        </p>
      )}
      <Field label="Full name">
        <input name="name" required maxLength={80} defaultValue={state.fields?.name} className={inputClass} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" required defaultValue={state.fields?.email} className={inputClass} />
      </Field>
      <Field label="Temporary password" hint="At least 10 characters.">
        <input name="password" type="password" required minLength={10} autoComplete="new-password" className={inputClass} />
      </Field>
      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? "Adding…" : "Add admin"}
      </button>
    </form>
  )
}
