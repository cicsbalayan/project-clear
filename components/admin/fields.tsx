import type { ReactNode } from "react"

export const inputClass =
  "h-12 w-full rounded-md border border-line-strong bg-surface px-3 text-base text-ink placeholder:text-muted disabled:opacity-60"

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </label>
  )
}

export const buttonClass = {
  primary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-md bg-cobalt px-4 font-semibold text-on-cobalt transition-opacity hover:opacity-90 disabled:opacity-60",
  secondary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-md bg-surface px-4 font-medium text-ink ring-1 ring-line-strong transition-colors hover:bg-surface-2",
  small:
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-surface px-3 text-sm font-medium text-ink-2 ring-1 ring-line-strong transition-colors hover:text-ink",
  danger:
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-surface px-3 text-sm font-medium text-danger ring-1 ring-line-strong transition-colors hover:bg-surface-2",
}

export function Flash({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-md bg-surface px-4 py-3 text-sm text-ok ring-1 ring-line">
      {children}
    </p>
  )
}
