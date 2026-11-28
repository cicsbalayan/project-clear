"use client"

import { useEffect } from "react"

import type { ChainScene } from "@/lib/chain"
import { chainStore } from "@/lib/chain-store"

/**
 * Hands a page's chain to the persistent 3D scene and tracks which of the
 * page's sections is in the middle of the screen.
 */
export function ChainData({ scene }: { scene: ChainScene }) {
  useEffect(() => {
    const { active } = chainStore.get()
    chainStore.set({
      scene,
      hovered: null,
      selected: null,
      active: scene.shots.some((s) => s.id === active) ? active : (scene.shots[0]?.id ?? ""),
    })
  }, [scene])

  useEffect(() => {
    const sections = scene.shots
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el))
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) chainStore.spy(entry.target.id)
      },
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 }
    )
    sections.forEach((el) => observer.observe(el))

    const mark = (id: string) => {
      document.querySelectorAll("[data-live]").forEach((el) => el.removeAttribute("data-live"))
      document.getElementById(id)?.setAttribute("data-live", "")
    }
    mark(chainStore.get().active)
    const unsubscribe = chainStore.subscribe((s, prev) => {
      if (s.active !== prev.active) mark(s.active)
    })
    return () => {
      observer.disconnect()
      unsubscribe()
    }
  }, [scene.shots])

  return null
}
