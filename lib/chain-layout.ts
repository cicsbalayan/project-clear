import type { ChainBlock, ShotFocus } from "@/lib/chain"

/**
 * The chain winds upward around a vertical axis: genesis at the bottom,
 * the newest block at the top. A spiral keeps a few hundred blocks inside
 * one frame without shrinking them to dust.
 */

export type V3 = [number, number, number]

export type ChainLayout = {
  positions: V3[]
  sizes: number[]
  height: number
  radius: number
  /** Index of the first block of each calendar month, with its label. */
  epochs: { index: number; label: string }[]
}

const RADIUS = 4.2
const ANGLE_STEP = 0.52
const RISE = 0.36

const MONTH = new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric", timeZone: "UTC" })

export function layoutChain(blocks: ChainBlock[]): ChainLayout {
  const amounts = blocks.filter((b) => b.kind !== "genesis").map((b) => b.amount)
  const max = Math.max(1, ...amounts)
  const positions: V3[] = []
  const sizes: number[] = []
  const epochs: { index: number; label: string }[] = []
  let lastMonth = ""

  blocks.forEach((b, i) => {
    const angle = i * ANGLE_STEP
    positions.push([Math.cos(angle) * RADIUS, i * RISE, Math.sin(angle) * RADIUS])
    // Area-ish scaling so a ₱50 snack and a ₱50,000 sponsorship both read.
    sizes.push(b.kind === "genesis" ? 1.25 : 0.42 + 0.55 * Math.sqrt(b.amount / max))
    const month = b.date.slice(0, 7)
    if (b.kind !== "genesis" && month !== lastMonth) {
      epochs.push({ index: i, label: MONTH.format(new Date(`${month}-01T00:00:00Z`)) })
      lastMonth = month
    }
  })

  return {
    positions,
    sizes,
    height: Math.max(RISE, (blocks.length - 1) * RISE),
    radius: RADIUS,
    epochs,
  }
}

/** Point on the spiral at a fractional block index, for flowing packets. */
export function pointAt(t: number): V3 {
  const angle = t * ANGLE_STEP
  return [Math.cos(angle) * RADIUS, t * RISE, Math.sin(angle) * RADIUS]
}

/** Unit vector pointing out from the axis at a block. */
function outward(p: V3): V3 {
  const len = Math.hypot(p[0], p[2]) || 1
  return [p[0] / len, 0, p[2] / len]
}

/** Camera position and look-at target for a shot, from the chain's shape. */
export function resolveShot(focus: ShotFocus, layout: ChainLayout): { position: V3; target: V3 } {
  const { positions, height } = layout
  const head = positions[positions.length - 1]
  const genesis = positions[0]
  const mid = height / 2
  // Far enough to fit the whole spiral, never closer than a sensible minimum.
  const wide = Math.max(15, height * 1.15 + 9)

  switch (focus) {
    case "overview":
      return { position: [wide * 0.72, mid + wide * 0.32, wide * 0.78], target: [0, mid, 0] }
    case "head": {
      // Out from the newest block and a little above, far enough that its
      // balance label sits in frame with the top of the spiral.
      const o = outward(head)
      return {
        position: [head[0] + o[0] * 8.5 + o[2] * 2.5, head[1] + 3.4, head[2] + o[2] * 8.5 - o[0] * 2.5],
        target: [head[0] * 0.55, head[1] + 0.4, head[2] * 0.55],
      }
    }
    case "outflow":
      return {
        position: [wide * 0.95, mid + 1.5, -wide * 0.35],
        target: [0, mid, 0],
      }
    case "inflow":
      return {
        position: [-wide * 0.95, mid - 0.5, wide * 0.3],
        target: [0, mid + 0.5, 0],
      }
    case "epochs":
      return { position: [0.5, mid + 2, wide * 1.05], target: [0, mid, 0] }
    case "genesis": {
      // Low, beside the first block, looking up the first turns of the spiral.
      const o = outward(genesis)
      return {
        position: [genesis[0] + o[0] * 10 + o[2] * 3, genesis[1] + 1.2, genesis[2] + o[2] * 10 - o[0] * 3],
        target: [genesis[0] * 0.4, genesis[1] + Math.min(height, 8) * 0.35, genesis[2] * 0.4],
      }
    }
  }
}
