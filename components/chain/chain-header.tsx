"use client"

import type { ReactNode } from "react"
import { RiFocus3Line } from "@remixicon/react"

import { Wordmark } from "@/components/site-chrome"
import { chainStore, useChain } from "@/lib/chain-store"

/** Floating header over the 3D chain: wordmark, tabs, free look. No admin link. */
export function ChainHeader({ tabs }: { tabs: ReactNode }) {
  const freeLook = useChain((s) => s.freeLook)
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 bg-[linear-gradient(to_bottom,rgb(4_7_15/0.94),rgb(4_7_15/0.6)_70%,transparent)]">
      <div className="mx-auto flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 2xl:px-20">
        <div className="pointer-events-auto flex min-w-0 items-center gap-6">
          <Wordmark />
          <div className="hidden lg:block">{tabs}</div>
        </div>
        <button
          type="button"
          aria-pressed={freeLook}
          onClick={() => chainStore.set({ freeLook: !freeLook, hovered: null, selected: null })}
          className={`pointer-events-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm font-medium backdrop-blur-md transition-colors ${
            freeLook
              ? "border-[#5ce1ff] bg-[rgb(92_225_255/0.1)] text-[#5ce1ff]"
              : "border-line-strong bg-[rgb(10_15_36/0.7)] text-ink hover:border-[#5ce1ff]"
          }`}
        >
          <RiFocus3Line className="size-4" />
          {freeLook ? "Exit free look" : "Free look"}
        </button>
      </div>
      <div className="pointer-events-auto lg:hidden">{tabs}</div>
    </header>
  )
}
