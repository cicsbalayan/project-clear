"use client"

import { useActionState } from "react"
import Link from "next/link"

import { saveEvent, type FormState } from "@/app/admin/actions"
import { Field, buttonClass, inputClass } from "./fields"

export type EventDefaults = {
  id?: string
  name: string
  heldOn: string
  endsOn: string
  description: string
}

export function EventForm({
  defaults,
  maxDate,
  cancelHref,
}: {
  defaults: EventDefaults
  /** Last day of the current academic year. */
  maxDate: string
  cancelHref?: string
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveEvent, {})
  const f = state.fields
  const editing = Boolean(defaults.id)

  return (
    <form action={action} className="flex flex-col gap-4" key={state.error ?? "fresh"}>
      <input type="hidden" name="id" value={defaults.id ?? ""} />
      {state.error && (
        <p role="alert" className="rounded-md bg-surface-2 px-3 py-2.5 text-sm text-danger ring-1 ring-line">
          {state.error}
        </p>
      )}
      <Field label="Event name">
        <input
          name="name"
          required
          maxLength={120}
          placeholder="TECHQUEST: IT Fundamentals Challenge"
          defaultValue={f?.name ?? defaults.name}
          className={inputClass}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts on">
          <input
            name="heldOn"
            type="date"
            required
            min="2010-08-01"
            max={maxDate}
            defaultValue={f?.heldOn ?? defaults.heldOn}
            className={inputClass}
          />
        </Field>
        <Field label="Ends on (optional)">
          <input
            name="endsOn"
            type="date"
            min="2010-08-01"
            defaultValue={f?.endsOn ?? defaults.endsOn}
            className={inputClass}
          />
        </Field>
      </div>
      <Field label="Description (optional)" hint="One or two sentences students will see on the event page.">
        <textarea
          name="description"
          maxLength={500}
          rows={3}
          defaultValue={f?.description ?? defaults.description}
          className={`${inputClass} h-auto py-2.5`}
        />
      </Field>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={`${buttonClass.primary} flex-1 sm:flex-none`}>
          {pending ? "Saving…" : editing ? "Save changes" : "Add event"}
        </button>
        {cancelHref && (
          <Link href={cancelHref} className={`${buttonClass.secondary} flex-1 sm:flex-none`}>
            Cancel
          </Link>
        )}
      </div>
    </form>
  )
}
