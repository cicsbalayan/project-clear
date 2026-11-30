"use client"

import { useFormStatus } from "react-dom"
import { RiDeleteBinLine } from "@remixicon/react"

import { deleteTransaction } from "@/app/admin/transaction-actions"
import { buttonClass } from "./fields"

function Submit({ description }: { description: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonClass.danger}
      onClick={(e) => {
        if (!confirm(`Delete "${description}"? It will disappear from the public ledger. The deletion is logged.`)) {
          e.preventDefault()
        }
      }}
    >
      <RiDeleteBinLine aria-hidden className="size-4" />
      {pending ? "Deleting…" : "Delete"}
    </button>
  )
}

export function DeleteTransactionButton({ id, description }: { id: string; description: string }) {
  return (
    <form action={deleteTransaction}>
      <input type="hidden" name="id" value={id} />
      <Submit description={description} />
    </form>
  )
}
