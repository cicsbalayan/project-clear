"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  PointsMaterial,
} from "three"

import { dotTexture } from "./textures"
import { motion } from "./chain-mesh"

/** Seeded random so the network looks the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

/**
 * Peer nodes floating around the chain, each wired to its nearest
 * neighbours. Pure atmosphere: it rotates slowly and never takes clicks.
 */
export function Network({ center }: { center: number }) {
  const group = useRef<Group>(null)
  const { points, lines } = useMemo(() => {
    const rand = seeded(20262027)
    const count = 72
    const pos: number[][] = []
    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)
      const r = 20 + rand() * 18
      pos.push([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.55, r * Math.sin(phi) * Math.sin(theta)])
    }
    const pointGeo = new BufferGeometry()
    pointGeo.setAttribute("position", new BufferAttribute(new Float32Array(pos.flat()), 3))

    const seg: number[] = []
    pos.forEach((a, i) => {
      const near = pos
        .map((b, j) => ({ j, d: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) }))
        .filter((x) => x.j > i)
        .sort((x, y) => x.d - y.d)
        .slice(0, 2)
      for (const { j } of near) seg.push(...a, ...pos[j])
    })
    const lineGeo = new BufferGeometry()
    lineGeo.setAttribute("position", new BufferAttribute(new Float32Array(seg), 3))
    return { points: pointGeo, lines: lineGeo }
  }, [])

  const pointMat = useMemo(
    () =>
      new PointsMaterial({
        size: 0.9,
        map: dotTexture(),
        color: "#7f9bff",
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    []
  )
  const lineMat = useMemo(
    () => new LineBasicMaterial({ color: "#2b3a8f", transparent: true, opacity: 0.45, toneMapped: false }),
    []
  )

  useFrame((_, dt) => {
    if (group.current && !motion.reduced) group.current.rotation.y += dt * 0.02
  })

  return (
    <group ref={group} position={[0, center, 0]}>
      <points geometry={points} material={pointMat} />
      <lineSegments geometry={lines} material={lineMat} />
    </group>
  )
}
