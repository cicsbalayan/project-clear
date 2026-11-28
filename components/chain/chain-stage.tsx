"use client"

import { useEffect, useRef } from "react"
import dynamic from "next/dynamic"
import {
  RiCloseLine,
  RiCursorLine,
  RiDragMove2Line,
  RiExternalLinkLine,
} from "@remixicon/react"

import { shortId } from "@/lib/chain"
import { chainStore, useChain } from "@/lib/chain-store"
import { KIND_LABEL, formatPeso } from "@/lib/ledger"
import { formatDate } from "@/lib/terms"

const ChainCanvas = dynamic(() => import("./three/chain-canvas"), { ssr: false, loading: () => null })

/* ------------------------------------------------------------------ */
/* Backdrop                                                             */
/* ------------------------------------------------------------------ */

function Backdrop() {
  const ready = useChain((s) => s.ready)
  const freeLook = useChain((s) => s.freeLook)
  return (
    <div aria-hidden className="fixed inset-0 z-0">
      {/* Shown until WebGL is up, and if it never comes up. */}
      <div className="absolute inset-0 bg-[radial-gradient(55%_45%_at_70%_40%,rgb(58_91_255/0.22),transparent_70%),radial-gradient(35%_35%_at_20%_85%,rgb(231_102_36/0.12),transparent_70%)]" />
      <div className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
        <ChainCanvas />
      </div>
      <div
        className={`pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,var(--paper)_6%,transparent_55%)] transition-opacity duration-500 lg:bg-[linear-gradient(to_right,rgb(4_7_15/0.78),transparent_48%)] ${
          freeLook ? "opacity-0" : ""
        }`}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Camera bar                                                           */
/* ------------------------------------------------------------------ */

function CameraBar() {
  const scene = useChain((s) => s.scene)
  const active = useChain((s) => s.active)
  const strip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = strip.current
    const chip = el?.querySelector<HTMLElement>(`[data-cam="${active}"]`)
    if (!el || !chip || el.scrollWidth <= el.clientWidth) return
    el.scrollTo({ left: chip.offsetLeft - el.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" })
  }, [active])

  if (!scene || scene.shots.length < 2) return null
  return (
    <nav
      aria-label="Cameras"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[linear-gradient(to_top,var(--paper)_60%,rgb(4_7_15/0.85))] pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:inset-x-auto lg:bottom-5 lg:left-1/2 lg:w-max lg:-translate-x-1/2 lg:rounded-lg lg:border lg:bg-[rgb(10_15_36/0.85)] lg:pb-0"
    >
      <div className="flex items-center">
        <div ref={strip} className="scrollbar-none flex gap-1 overflow-x-auto px-3 py-2 lg:px-1.5 lg:py-1.5">
          {scene.shots.map((shot, i) => {
            const on = shot.id === active
            return (
              <button
                key={shot.id}
                type="button"
                data-cam={shot.id}
                aria-current={on ? "true" : undefined}
                aria-label={`${shot.label}, camera ${i + 1}: ${shot.shotName}`}
                onClick={() => chainStore.goTo(shot.id)}
                className={`flex h-9 shrink-0 items-center gap-2 rounded-md pr-3 pl-2 text-sm transition-colors ${
                  on ? "bg-[rgb(92_225_255/0.12)] text-ink" : "text-muted hover:bg-surface hover:text-ink"
                }`}
              >
                <span
                  aria-hidden
                  className={`grid size-5 place-items-center rounded-sm text-[11px] font-semibold ring-1 ${
                    on ? "bg-[#5ce1ff] text-[#031018] ring-[#5ce1ff]" : "ring-line-strong"
                  }`}
                >
                  {i + 1}
                </span>
                <span className="font-medium whitespace-nowrap">{shot.label}</span>
              </button>
            )
          })}
        </div>
        <p className="hidden shrink-0 border-l border-line px-3 text-xs text-muted [font-stretch:85%] xl:block">
          Keys 1 to {scene.shots.length}
        </p>
      </div>
    </nav>
  )
}

/* ------------------------------------------------------------------ */
/* Viewfinder                                                           */
/* ------------------------------------------------------------------ */

function Corners() {
  const corner = "absolute size-6 border-[rgb(230_234_255/0.22)]"
  return (
    <div aria-hidden className="pointer-events-none fixed inset-3 z-20 sm:inset-5">
      <span className={`${corner} top-0 left-0 border-t border-l`} />
      <span className={`${corner} top-0 right-0 border-t border-r`} />
      <span className={`${corner} bottom-14 left-0 border-b border-l lg:bottom-0`} />
      <span className={`${corner} right-0 bottom-14 border-r border-b lg:bottom-0`} />
    </div>
  )
}

function Readout() {
  const scene = useChain((s) => s.scene)
  const active = useChain((s) => s.active)
  const freeLook = useChain((s) => s.freeLook)
  const index = scene?.shots.findIndex((s) => s.id === active) ?? -1
  const shot = index >= 0 ? scene!.shots[index] : null
  if (!shot && !freeLook) return null
  return (
    <div className="pointer-events-none fixed top-[7.25rem] left-4 z-20 sm:left-6 lg:top-24 lg:right-10 lg:left-auto">
      <p
        key={freeLook ? "free" : active}
        className="flex items-baseline gap-2.5 rounded-sm bg-[rgb(4_7_15/0.6)] px-2 py-1 text-sm backdrop-blur-sm [font-stretch:85%]"
      >
        <span className="font-semibold text-[#5ce1ff]">{freeLook ? "Free look" : `CAM ${index + 1}`}</span>
        <span className="text-ink-2">{freeLook ? "Drag to orbit" : shot?.shotName}</span>
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Block tooltip and details card                                       */
/* ------------------------------------------------------------------ */

function BlockTip() {
  const scene = useChain((s) => s.scene)
  const hovered = useChain((s) => s.hovered)
  const tip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (tip.current) tip.current.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 18}px)`
    }
    window.addEventListener("pointermove", move, { passive: true })
    return () => window.removeEventListener("pointermove", move)
  }, [])

  const block = hovered !== null ? scene?.blocks[hovered] : null
  return (
    <div
      ref={tip}
      aria-hidden
      className={`pointer-events-none fixed top-0 left-0 z-50 hidden max-w-64 rounded-md border border-line bg-[rgb(10_15_36/0.95)] px-3 py-2 text-sm shadow-lg [@media(pointer:fine)]:block ${
        block ? "opacity-100" : "opacity-0"
      }`}
    >
      {block && (
        <>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <RiCursorLine className="size-3.5 text-[#5ce1ff]" />
            {block.kind === "genesis" ? "Genesis block" : `Block ${hovered}, click for details`}
          </p>
          <p className="mt-0.5 font-medium text-pretty">{block.description}</p>
          {block.kind !== "genesis" && (
            <p className="type-amount mt-0.5">
              {block.kind === "collection" ? "+" : "−"}
              {formatPeso(block.amount)}
            </p>
          )}
        </>
      )}
    </div>
  )
}

function BlockCard() {
  const scene = useChain((s) => s.scene)
  const selected = useChain((s) => s.selected)
  const block = selected !== null ? scene?.blocks[selected] : null
  if (!block) return null
  const isIn = block.kind === "collection"

  return (
    <aside
      aria-label="Block details"
      className="fixed inset-x-3 bottom-16 z-40 rounded-lg border border-line bg-[rgb(10_15_36/0.96)] p-4 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:right-6 sm:w-80 lg:bottom-24"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted">
            {block.kind === "genesis" ? "Genesis block" : `Block ${selected}`}
            {block.kind !== "genesis" && (
              <span className="ml-2 font-mono text-[11px] text-ink-2">{shortId(block.id)}</span>
            )}
          </p>
          <p className="mt-1 font-semibold text-pretty">{block.description}</p>
        </div>
        <button
          type="button"
          onClick={() => chainStore.set({ selected: null })}
          aria-label="Close block details"
          className="grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-surface hover:text-ink"
        >
          <RiCloseLine className="size-5" />
        </button>
      </div>
      {block.kind === "genesis" ? (
        <p className="mt-3 text-sm text-ink-2">
          The starting point of this chain: {formatPeso(block.amount)} carried in from before{" "}
          {formatDate(block.date, "long")}.
        </p>
      ) : (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-muted">Amount</dt>
          <dd className="type-amount font-semibold">
            {isIn ? "+" : "−"}
            {formatPeso(block.amount)}
          </dd>
          <dt className="text-muted">Type</dt>
          <dd className="flex items-center gap-2">
            <span aria-hidden className={`size-2.5 rounded-full ${isIn ? "bg-in" : "bg-out"}`} />
            {KIND_LABEL[block.kind]}, {block.category.toLowerCase()}
          </dd>
          <dt className="text-muted">Date</dt>
          <dd>{formatDate(block.date, "long")}</dd>
          {block.eventName && (
            <>
              <dt className="text-muted">Event</dt>
              <dd>{block.eventName}</dd>
            </>
          )}
          {block.reference && (
            <>
              <dt className="text-muted">Reference</dt>
              <dd>{block.reference}</dd>
            </>
          )}
        </dl>
      )}
      {block.receiptUrl && (
        <a
          href={block.receiptUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-3 inline-flex items-center gap-1 text-sm text-cobalt-ink hover:underline"
        >
          View receipt
          <RiExternalLinkLine aria-hidden className="size-3.5" />
        </a>
      )}
    </aside>
  )
}

function FreeLookHint() {
  const freeLook = useChain((s) => s.freeLook)
  if (!freeLook) return null
  return (
    <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 lg:bottom-24">
      <div className="flex max-w-md items-center gap-3 rounded-lg border border-line bg-[rgb(10_15_36/0.95)] py-2 pr-2 pl-4 text-sm shadow-xl backdrop-blur-md">
        <RiDragMove2Line className="size-4 shrink-0 text-[#5ce1ff]" />
        <p className="text-pretty text-ink-2">Drag to look around the chain. Tap a block to see what it is.</p>
        <button
          type="button"
          onClick={() => chainStore.set({ freeLook: false })}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-surface px-2.5 font-medium hover:bg-surface-2"
        >
          <RiCloseLine className="size-4" />
          Exit
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Wiring                                                               */
/* ------------------------------------------------------------------ */

function useWiring() {
  // Same-page section links cut straight to their camera.
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      const link = (e.target as Element).closest?.("a[href*='#']") as HTMLAnchorElement | null
      if (!link) return
      const url = new URL(link.href, window.location.href)
      if (url.pathname !== window.location.pathname) return
      const id = url.hash.slice(1)
      if (!chainStore.get().scene?.shots.some((s) => s.id === id)) return
      e.preventDefault()
      chainStore.goTo(id)
    }
    document.addEventListener("click", click)
    return () => document.removeEventListener("click", click)
  }, [])

  // 1–9 switch cameras, F toggles free look, Esc closes things.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) return
      const { scene, freeLook, selected } = chainStore.get()
      const n = Number(e.key)
      if (scene && n >= 1 && n <= scene.shots.length) chainStore.goTo(scene.shots[n - 1].id)
      else if (e.key === "f" || e.key === "F") chainStore.set({ freeLook: !freeLook, hovered: null })
      else if (e.key === "Escape") {
        if (selected !== null) chainStore.set({ selected: null })
        else if (freeLook) chainStore.set({ freeLook: false })
      }
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [])

  // Free look hides the page and stops it scrolling.
  useEffect(
    () =>
      chainStore.subscribe((s, prev) => {
        if (s.freeLook === prev.freeLook) return
        const content = document.getElementById("chain-content")
        if (s.freeLook) {
          document.documentElement.setAttribute("data-freelook", "")
          content?.setAttribute("inert", "")
        } else {
          document.documentElement.removeAttribute("data-freelook")
          content?.removeAttribute("inert")
        }
      }),
    []
  )
}

export function ChainStage() {
  useWiring()
  return (
    <>
      <Backdrop />
      <Corners />
      <Readout />
      <BlockTip />
      <BlockCard />
      <CameraBar />
      <FreeLookHint />
    </>
  )
}
