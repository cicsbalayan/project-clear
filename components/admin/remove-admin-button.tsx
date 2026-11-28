"use client"

import { useFormStatus } from "react-dom"

import { removeAdmin } from "@/app/admin/actions"
import { buttonClass } from "./fields"

function Submit({ name }: { name: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonClass.danger}
      onClick={(e) => {
        if (!confirm(`Remove ${name} as an admin? They'll be signed out and lose access.`)) e.preventDefault()
      }}
    >
      {pending ? "Removing…" : "Remove"}
    </button>
  )
}

export function RemoveAdminButton({ userId, name }: { userId: string; name: string }) {
  return (
    <form action={removeAdmin}>
      <input type="hidden" name="userId" value={userId} />
      <Submit name={name} />
    </form>
  )
}
