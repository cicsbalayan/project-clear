"use client"

import { useSyncExternalStore } from "react"

import type { ChainScene } from "@/lib/chain"

/**
 * Shared between the page (scroll position, camera bar, block card) and the
 * WebGL scene. The scene reads it every frame with chainStore.get(), so
 * camera moves never cause React re-renders.
 */
export type ChainState = {
  scene: ChainScene | null
  /** Section whose camera is live. */
  active: string
  freeLook: boolean
  /** Block index under the pointer. */
  hovered: number | null
  /** Block index whose details card is open. */
  selected: number | null
  ready: boolean
}

type Listener = (state: ChainState, prev: ChainState) => void

let state: ChainState = {
  scene: null,
  active: "",
  freeLook: false,
  hovered: null,
  selected: null,
  ready: false,
}
const initial = state
const listeners = new Set<Listener>()
let lockUntil = 0
let jump: AbortController | null = null

function sectionAtCenter() {
  const mid = window.innerHeight / 2
  for (const shot of state.scene?.shots ?? []) {
    const rect = document.getElementById(shot.id)?.getBoundingClientRect()
    if (rect && rect.top <= mid && rect.bottom > mid) return shot.id
  }
  return null
}

export const chainStore = {
  get: () => state,
  set(patch: Partial<ChainState>) {
    const prev = state
    const next = { ...state, ...patch }
    if ((Object.keys(patch) as (keyof ChainState)[]).every((k) => prev[k] === next[k])) return
    state = next
    listeners.forEach((l) => l(state, prev))
  },
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  /** Scroll spy: ignored while a camera-button jump is still scrolling. */
  spy(id: string) {
    if (performance.now() < lockUntil) return
    chainStore.set({ active: id })
  },
  /** Cut to a camera and bring its section into view. */
  goTo(id: string) {
    const el = document.getElementById(id)
    if (!el) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    jump?.abort()
    const current = new AbortController()
    jump = current
    lockUntil = performance.now() + 1600
    chainStore.set({ active: id, freeLook: false, hovered: null })
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    const release = () => {
      if (current.signal.aborted) return
      current.abort()
      lockUntil = 0
      const centered = sectionAtCenter()
      if (centered) chainStore.set({ active: centered })
    }
    window.addEventListener("scrollend", release, { signal: current.signal })
    window.setTimeout(release, 1600)
  },
}

export function useChain<T>(selector: (s: ChainState) => T): T {
  return useSyncExternalStore(
    chainStore.subscribe,
    () => selector(chainStore.get()),
    () => selector(initial)
  )
}
