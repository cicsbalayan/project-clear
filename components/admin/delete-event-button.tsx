"use client"

import { useFormStatus } from "react-dom"
import { RiDeleteBinLine } from "@remixicon/react"

import { deleteEvent } from "@/app/admin/actions"
import { buttonClass } from "./fields"

function Submit({ name, count }: { name: string; count: number }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonClass.danger}
      onClick={(e) => {
        const linked =
          count > 0
            ? ` Its ${count} ${count === 1 ? "transaction stays" : "transactions stay"} in the ledger without an event.`
            : ""
        if (!confirm(`Delete the event "${name}"?${linked}`)) e.preventDefault()
      }}
    >
      <RiDeleteBinLine aria-hidden className="size-4" />
      {pending ? "Deleting…" : "Delete"}
    </button>
  )
}

export function DeleteEventButton({ id, name, count }: { id: string; name: string; count: number }) {
  return (
    <form action={deleteEvent}>
      <input type="hidden" name="id" value={id} />
      <Submit name={name} count={count} />
    </form>
  )
}
