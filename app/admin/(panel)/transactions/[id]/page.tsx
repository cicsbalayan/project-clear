import { Suspense } from "react"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { z } from "zod"

import { TransactionForm } from "@/components/admin/transaction-form"
import { centavosToInput } from "@/lib/ledger"
import { eventOptions, getTransaction } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import { FIRST_ACADEMIC_YEAR, academicYears, todayInManila } from "@/lib/terms"

export default function EditTransactionPage({ params }: PageProps<"/admin/transactions/[id]">) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="type-title mb-6">Edit transaction</h1>
      <Suspense fallback={<div className="h-[36rem] animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
        <EditTransaction params={params} />
      </Suspense>
    </div>
  )
}

async function EditTransaction({ params }: { params: PageProps<"/admin/transactions/[id]">["params"] }) {
  await requireAdmin()
  const { id } = await params
  await connection()
  if (!z.uuid().safeParse(id).success) notFound()

  const [row, events] = await Promise.all([getTransaction(id), eventOptions()])
  if (!row) notFound()

  return (
    <TransactionForm
      years={academicYears(FIRST_ACADEMIC_YEAR)}
      today={todayInManila()}
      defaults={{
        id: row.id,
        year: row.academicYear,
        term: row.term,
        occurredOn: row.occurredOn,
        kind: row.kind,
        category: row.category,
        description: row.description,
        amount: centavosToInput(row.amountCentavos),
        counterparty: row.counterparty ?? "",
        reference: row.reference ?? "",
        receiptUrl: row.receiptUrl ?? "",
        eventId: row.eventId ?? "",
        payers: row.payerSrCodes.join("\n"),
      }}
      events={events}
    />
  )
}
