"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from "three"

import { chainStore } from "@/lib/chain-store"
import { pointAt, type ChainLayout } from "@/lib/chain-layout"
import type { ChainScene } from "@/lib/chain"
import { formatPeso } from "@/lib/ledger"
import { dotTexture, frameTexture, labelTexture } from "./textures"

export const motion = { reduced: false }

const COLORS = {
  collection: new Color("#338ced"),
  expense: new Color("#e76624"),
  genesis: new Color("#d9e2ff"),
  link: new Color("#4b5fd6"),
  packet: new Color("#9fe8ff"),
}

const dummy = new Object3D()
const tmpColor = new Color()
const up = new Vector3(0, 1, 0)
const dir = new Vector3()
const turn = new Quaternion()
const noRaycast = () => null

/** How lit a block should be for the live camera's highlight rule. */
function litFor(kind: string, highlight: string) {
  if (highlight === "all" || kind === "genesis") return 1
  return kind === highlight ? 1 : 0.16
}

export function ChainMesh({ scene, layout }: { scene: ChainScene; layout: ChainLayout }) {
  const n = scene.blocks.length
  const shells = useRef<InstancedMesh>(null)
  const cores = useRef<InstancedMesh>(null)
  const links = useRef<InstancedMesh>(null)
  const packets = useRef<InstancedMesh>(null)
  /** Per-block brightness, eased toward the live camera's highlight. */
  const lit = useRef<Float32Array>(new Float32Array(0))
  const built = useRef({ start: -1, done: false })

  const geometry = useMemo(
    () => ({
      shell: new BoxGeometry(1, 1, 1),
      core: new BoxGeometry(0.38, 0.38, 0.38),
      link: new CylinderGeometry(0.035, 0.035, 1, 6),
      packet: new SphereGeometry(0.09, 8, 8),
    }),
    []
  )
  const materials = useMemo(
    () => ({
      shell: new MeshBasicMaterial({
        map: frameTexture(),
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        toneMapped: false,
      }),
      core: new MeshBasicMaterial({ toneMapped: false }),
      link: new MeshBasicMaterial({ color: COLORS.link, transparent: true, opacity: 0.55, toneMapped: false }),
      packet: new MeshBasicMaterial({
        color: COLORS.packet,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    }),
    []
  )

  // Restart the "mining" build-up whenever the data changes.
  useEffect(() => {
    built.current = { start: -1, done: false }
    lit.current = new Float32Array(n).fill(1)
  }, [scene.key, n])

  const packetCount = Math.min(24, Math.max(4, Math.floor(n / 4)))

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (built.current.start < 0) built.current.start = t
    const state = chainStore.get()
    const shot = scene.shots.find((s) => s.id === state.active)
    const highlight = state.freeLook ? "all" : (shot?.highlight ?? "all")
    const stagger = motion.reduced ? 0 : Math.min(0.045, 1.6 / Math.max(n, 1))
    const since = t - built.current.start
    const ease = motion.reduced ? 1 : 1 - Math.exp(-6 * dt)

    const shellMesh = shells.current
    const coreMesh = cores.current
    if (!shellMesh || !coreMesh) return
    if (lit.current.length !== n) lit.current = new Float32Array(n).fill(1)
    const glowOf = lit.current

    for (let i = 0; i < n; i++) {
      const block = scene.blocks[i]
      const [x, y, z] = layout.positions[i]
      const size = layout.sizes[i]
      // Each block pops in after the one below it.
      const local = motion.reduced ? 1 : Math.min(Math.max((since - i * stagger) / 0.35, 0), 1)
      const grow = local * local * (3 - 2 * local)
      const hover = state.hovered === i || state.selected === i ? 1.18 : 1

      glowOf[i] += (litFor(block.kind, highlight) - glowOf[i]) * ease

      dummy.position.set(x, y, z)
      dummy.rotation.set(0, -i * 0.52, 0)
      dummy.scale.setScalar(size * grow * hover)
      dummy.updateMatrix()
      shellMesh.setMatrixAt(i, dummy.matrix)

      dummy.rotation.set(motion.reduced ? 0.6 : t * 0.6 + i, motion.reduced ? 0.8 : t * 0.9 + i * 0.3, 0)
      dummy.scale.setScalar(size * grow * hover)
      dummy.updateMatrix()
      coreMesh.setMatrixAt(i, dummy.matrix)

      const base = COLORS[block.kind]
      const glow = glowOf[i] * (state.hovered === i || state.selected === i ? 1.5 : 1)
      shellMesh.setColorAt(i, tmpColor.copy(base).multiplyScalar(glow))
      coreMesh.setColorAt(i, tmpColor.copy(base).multiplyScalar(0.25 + 0.75 * glow))
    }
    shellMesh.instanceMatrix.needsUpdate = true
    coreMesh.instanceMatrix.needsUpdate = true
    if (shellMesh.instanceColor) shellMesh.instanceColor.needsUpdate = true
    if (coreMesh.instanceColor) coreMesh.instanceColor.needsUpdate = true

    // Links between consecutive blocks.
    const linkMesh = links.current
    if (linkMesh) {
      for (let i = 0; i < n - 1; i++) {
        const a = layout.positions[i]
        const b = layout.positions[i + 1]
        const show = motion.reduced ? 1 : Math.min(Math.max((since - (i + 1) * stagger) / 0.35, 0), 1)
        dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
        const len = dir.length()
        dummy.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
        dummy.quaternion.copy(turn.setFromUnitVectors(up, dir.normalize()))
        dummy.scale.set(show, len * show, show)
        dummy.updateMatrix()
        dummy.quaternion.identity()
        linkMesh.setMatrixAt(i, dummy.matrix)
      }
      linkMesh.instanceMatrix.needsUpdate = true
    }

    // Packets flow from genesis to the newest block, then loop.
    const packetMesh = packets.current
    if (packetMesh && n > 1) {
      const span = n - 1
      for (let p = 0; p < packetCount; p++) {
        const pos = motion.reduced ? (p / packetCount) * span : ((t * 2.2 + (p / packetCount) * span) % span)
        const [px, py, pz] = pointAt(pos)
        dummy.position.set(px, py, pz)
        dummy.rotation.set(0, 0, 0)
        const fade = Math.min(since / 1.5, 1)
        dummy.scale.setScalar(fade)
        dummy.updateMatrix()
        packetMesh.setMatrixAt(p, dummy.matrix)
      }
      packetMesh.instanceMatrix.needsUpdate = true
    }

    // Once built, refresh the bounds so pointer picking hits every block.
    if (!built.current.done && since > n * stagger + 0.5) {
      built.current.done = true
      shellMesh.computeBoundingSphere()
      shellMesh.computeBoundingBox()
    }
  })

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (e.instanceId === undefined) return
    chainStore.set({ hovered: e.instanceId })
    document.body.style.cursor = "pointer"
  }
  const out = () => {
    chainStore.set({ hovered: null })
    document.body.style.cursor = ""
  }
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 6 || e.instanceId === undefined) return
    chainStore.set({ selected: e.instanceId })
  }

  return (
    <group>
      <instancedMesh
        key={`shell-${scene.key}`}
        ref={shells}
        args={[geometry.shell, materials.shell, n]}
        onPointerMove={over}
        onPointerOut={out}
        onClick={click}
        frustumCulled={false}
      />
      <instancedMesh
        key={`core-${scene.key}`}
        ref={cores}
        args={[geometry.core, materials.core, n]}
        raycast={noRaycast}
        frustumCulled={false}
      />
      {n > 1 && (
        <instancedMesh
          key={`link-${scene.key}`}
          ref={links}
          args={[geometry.link, materials.link, n - 1]}
          raycast={noRaycast}
          frustumCulled={false}
        />
      )}
      {n > 1 && (
        <instancedMesh
          key={`packet-${scene.key}`}
          ref={packets}
          args={[geometry.packet, materials.packet, packetCount]}
          raycast={noRaycast}
          frustumCulled={false}
        />
      )}
      <Holograms scene={scene} layout={layout} />
      <Base layout={layout} />
    </group>
  )
}

/** Floating labels: balance over the newest block, the genesis note, month markers. */
function Holograms({ scene, layout }: { scene: ChainScene; layout: ChainLayout }) {
  const sprites = useMemo(() => {
    if (typeof document === "undefined") return []
    const n = scene.blocks.length
    const head = layout.positions[n - 1]
    const genesis = layout.positions[0]
    const out: { key: string; sprite: Sprite }[] = []

    const make = (
      key: string,
      title: string,
      value: string | null,
      accent: string,
      at: [number, number, number],
      height: number,
      onTop = false
    ) => {
      const { texture, aspect } = labelTexture(title, value, accent)
      const sprite = new Sprite(
        new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: !onTop, toneMapped: false })
      )
      // Balance and genesis labels read like a HUD: never hidden by blocks.
      if (onTop) sprite.renderOrder = 10
      sprite.position.set(...at)
      sprite.scale.set(height * aspect, height, 1)
      sprite.raycast = noRaycast
      out.push({ key, sprite })
    }

    if (n > 1) {
      make("head", scene.headLabel, formatPeso(scene.headValue), "#5ce1ff", [head[0], head[1] + layout.sizes[n - 1] + 1.1, head[2]], 1.15, true)
    }
    // Genesis label floats above the first block, like the balance above the
    // newest. On short chains that would collide with the balance label, so
    // it hangs below instead.
    const g = scene.blocks[0]
    const above = head[1] - genesis[1] > 4.5
    make(
      "genesis",
      scene.genesisLabel,
      g.amount !== 0 || scene.genesisLabel === "Carried over" ? formatPeso(g.amount) : null,
      "#d9e2ff",
      [genesis[0], above ? genesis[1] + layout.sizes[0] + 0.85 : genesis[1] - layout.sizes[0] - 0.75, genesis[2]],
      0.85,
      true
    )
    for (const epoch of layout.epochs) {
      const p = layout.positions[epoch.index]
      const len = Math.hypot(p[0], p[2]) || 1
      make(`epoch-${epoch.index}`, epoch.label, null, "#8b5cf6", [p[0] + (p[0] / len) * 1.9, p[1] + 0.15, p[2] + (p[2] / len) * 1.9], 0.42)
    }
    return out
  }, [scene, layout])

  useEffect(
    () => () => {
      for (const { sprite } of sprites) {
        sprite.material.map?.dispose()
        sprite.material.dispose()
      }
    },
    [sprites]
  )

  return (
    <group>
      {sprites.map(({ key, sprite }) => (
        <primitive key={key} object={sprite} />
      ))}
    </group>
  )
}

/** A faint ring and glow under the spiral, so it stands on something. */
function Base({ layout }: { layout: ChainLayout }) {
  const ring = useMemo(() => new TorusGeometry(layout.radius + 1.2, 0.02, 6, 96), [layout.radius])
  const disc = useMemo(() => new PlaneGeometry(1, 1), [])
  const glow = useMemo(
    () =>
      new MeshBasicMaterial({
        map: dotTexture(),
        color: "#3a5bff",
        transparent: true,
        opacity: 0.35,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    []
  )
  return (
    <group position={[0, -0.9, 0]}>
      <mesh geometry={ring} rotation={[Math.PI / 2, 0, 0]} raycast={noRaycast}>
        <meshBasicMaterial color="#5ce1ff" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <mesh geometry={disc} material={glow} rotation={[-Math.PI / 2, 0, 0]} scale={(layout.radius + 4) * 2.2} raycast={noRaycast} />
    </group>
  )
}
