"use client"

import { useMemo, useRef } from "react"
import { Canvas, useFrame } from "@react-three/fiber"

import { chainStore, useChain } from "@/lib/chain-store"
import { layoutChain } from "@/lib/chain-layout"
import { CameraRig } from "./camera-rig"
import { ChainMesh, motion } from "./chain-mesh"
import { Network } from "./network"

if (typeof window !== "undefined") {
  motion.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/** Marks the scene ready after its first frames, so the page can fade it in. */
function ReadySignal() {
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 3) chainStore.set({ ready: true })
  })
  return null
}

function Scene() {
  const scene = useChain((s) => s.scene)
  const layout = useMemo(() => (scene ? layoutChain(scene.blocks) : null), [scene])
  if (!scene || !layout) return null
  const far = Math.max(60, layout.height * 3 + 40)
  return (
    <>
      <fog attach="fog" args={["#04070f", far * 0.35, far]} />
      <CameraRig scene={scene} layout={layout} />
      <ChainMesh scene={scene} layout={layout} />
      <Network center={layout.height / 2} />
      <ReadySignal />
    </>
  )
}

export default function ChainCanvas() {
  return (
    <Canvas
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 40, position: [30, 30, 30], near: 0.1, far: 400 }}
      fallback={null}
    >
      <color attach="background" args={["#04070f"]} />
      <Scene />
    </Canvas>
  )
}
