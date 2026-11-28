import { Suspense } from "react"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { z } from "zod"

import { EventForm } from "@/components/admin/event-form"
import { getEvent } from "@/lib/queries"
import { requireAdmin } from "@/lib/session"
import { currentAcademicYear, yearRange } from "@/lib/terms"

export default function EditEventPage({ params }: PageProps<"/admin/events/[id]">) {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="type-title mb-6">Edit event</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface ring-1 ring-line" />}>
        <EditEvent params={params} />
      </Suspense>
    </div>
  )
}

async function EditEvent({ params }: { params: PageProps<"/admin/events/[id]">["params"] }) {
  await requireAdmin()
  const { id } = await params
  await connection()
  if (!z.uuid().safeParse(id).success) notFound()
  const row = await getEvent(id)
  if (!row) notFound()

  return (
    <div className="rounded-lg bg-surface p-4 ring-1 ring-line sm:p-5">
      <EventForm
        maxDate={yearRange(currentAcademicYear()).to}
        cancelHref={`/admin/events?year=${row.academicYear}`}
        defaults={{
          id: row.id,
          name: row.name,
          heldOn: row.heldOn,
          endsOn: row.endsOn ?? "",
          description: row.description ?? "",
        }}
      />
    </div>
  )
}
