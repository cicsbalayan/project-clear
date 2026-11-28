"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { PerspectiveCamera, Vector3 } from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

import { chainStore } from "@/lib/chain-store"
import { resolveShot, type ChainLayout } from "@/lib/chain-layout"
import type { ChainScene } from "@/lib/chain"
import { motion } from "./chain-mesh"

const wantPos = new Vector3()
const wantLook = new Vector3()

/**
 * Flies between shots. Normal mode eases toward the live section's shot
 * with a little pointer parallax; free look hands the camera to orbit
 * controls.
 */
export function CameraRig({ scene, layout }: { scene: ChainScene; layout: ChainLayout }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const get = useThree((s) => s.get)

  const look = useMemo(() => new Vector3(), [])
  const offset = useRef({ x: 0, y: 0 })
  const pointer = useRef({ x: 0, y: 0 })
  const controls = useMemo(() => {
    const c = new OrbitControls(camera)
    c.enableDamping = true
    c.dampingFactor = 0.08
    c.enablePan = false
    c.minDistance = 3
    c.maxDistance = 120
    c.rotateSpeed = 0.7
    c.enabled = false
    return c
  }, [camera])

  // First visit: start far out and fly in.
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    const shot = resolveShot(scene.shots[0]?.focus ?? "overview", layout)
    if (motion.reduced) camera.position.set(...shot.position)
    else camera.position.set(shot.position[0] * 2.2, shot.position[1] + 20, shot.position[2] * 2.2)
    look.set(...shot.target)
    camera.lookAt(look)
  }, [camera, layout, look, scene.shots])

  useEffect(() => {
    return chainStore.subscribe((s, prev) => {
      if (s.freeLook === prev.freeLook) return
      if (s.freeLook) {
        controls.target.copy(look)
        controls.connect(gl.domElement)
        controls.enabled = true
      } else {
        controls.enabled = false
        controls.disconnect()
      }
    })
  }, [controls, gl, look])

  useEffect(() => () => controls.dispose(), [controls])

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener("pointermove", move, { passive: true })
    return () => window.removeEventListener("pointermove", move)
  }, [])

  useEffect(() => {
    const lens = get().camera as PerspectiveCamera
    const aspect = size.width / size.height
    lens.fov = aspect < 1 ? 55 : aspect < 1.4 ? 46 : 40
    lens.updateProjectionMatrix()
  }, [get, size])

  useFrame(({ clock }, dt) => {
    const state = chainStore.get()
    const step = Math.min(dt, 0.1)
    const ease = motion.reduced ? 1 : 1 - Math.exp(-2.2 * step)
    const { width: w, height: h } = size
    const aspect = w / h

    // Keep the subject beside the text panel: right of it on desktop,
    // above it on phones.
    const wantX = state.freeLook ? 0 : w >= 1024 ? -0.2 * w : 0
    const wantY = state.freeLook ? 0 : w < 1024 ? (aspect < 1 ? 0.21 : 0.14) * h : 0
    const k = motion.reduced ? 1 : 1 - Math.exp(-4 * step)
    offset.current.x += (wantX - offset.current.x) * k
    offset.current.y += (wantY - offset.current.y) * k
    camera.setViewOffset(w, h, offset.current.x, offset.current.y, w, h)

    if (state.freeLook) {
      controls.update(step)
      look.copy(controls.target)
      return
    }

    const shot = scene.shots.find((s) => s.id === state.active) ?? scene.shots[0]
    if (!shot) return
    const { position, target } = resolveShot(shot.focus, layout)
    wantLook.set(...target)
    wantPos.set(...position)

    // Narrow screens: pull back so the subject still fits.
    const pull = aspect < 1 ? Math.min(1.7, 0.78 / aspect) : aspect < 1.4 ? 1.15 : 1
    wantPos.sub(wantLook).multiplyScalar(pull).add(wantLook)

    if (!motion.reduced) {
      const d = wantPos.distanceTo(wantLook)
      const t = clock.elapsedTime
      wantPos.x += pointer.current.x * 0.04 * d + Math.sin(t * 0.3) * 0.01 * d
      wantPos.y += -pointer.current.y * 0.03 * d + Math.sin(t * 0.23) * 0.008 * d
    }

    camera.position.lerp(wantPos, ease)
    look.lerp(wantLook, ease)
    camera.lookAt(look)
  })

  return null
}
