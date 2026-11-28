import type { ReactNode } from "react"

/**
 * A page section filmed by its own camera. The section lets pointer events
 * fall through to the 3D chain; only the panel takes them.
 * Phones: chain on top, panel below. Desktop: panel left, chain right.
 */
export function ChainSection({
  id,
  children,
  wide,
  bare,
}: {
  id: string
  children: ReactNode
  /** Wider panel for long lists. */
  wide?: boolean
  /** Desktop only: no panel box, text sits straight on the scene. */
  bare?: boolean
}) {
  return (
    <section
      id={id}
      data-shot={id}
      aria-labelledby={`${id}-title`}
      className="pointer-events-none relative flex min-h-svh flex-col justify-end px-4 pt-[46svh] pb-24 sm:px-6 lg:justify-center lg:px-10 lg:pt-28 lg:pb-28 2xl:px-20"
    >
      <div
        className={`chain-panel pointer-events-auto w-full p-5 sm:p-7 md:max-w-xl lg:max-w-[28rem] xl:max-w-[34rem] ${
          wide ? "xl:max-w-[40rem]" : ""
        } ${bare ? "lg:chain-panel-bare" : ""}`}
      >
        {children}
      </div>
    </section>
  )
}

export function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={`${id}-title`} className="type-title mb-4">
      {children}
    </h2>
  )
}
