import { CanvasTexture, SRGBColorSpace } from "three"

function canvas(w: number, h: number) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  return { c, ctx: c.getContext("2d")! }
}

function texture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Glass block face: bright frame, faint fill, corner ticks. Tinted per block. */
let frame: CanvasTexture | null = null
export function frameTexture() {
  if (frame) return frame
  const { c, ctx } = canvas(128, 128)
  ctx.fillStyle = "rgba(255,255,255,0.07)"
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = "rgba(255,255,255,0.95)"
  ctx.lineWidth = 6
  ctx.strokeRect(3, 3, 122, 122)
  ctx.strokeStyle = "rgba(255,255,255,0.35)"
  ctx.lineWidth = 2
  ctx.strokeRect(18, 18, 92, 92)
  ctx.fillStyle = "rgba(255,255,255,0.9)"
  for (const [x, y] of [
    [18, 18],
    [104, 18],
    [18, 104],
    [104, 104],
  ]) {
    ctx.fillRect(x, y, 6, 6)
  }
  frame = texture(c)
  return frame
}

/** Soft round glow for packets and node points. */
let dot: CanvasTexture | null = null
export function dotTexture() {
  if (dot) return dot
  const { c, ctx } = canvas(64, 64)
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.3, "rgba(255,255,255,0.6)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  dot = texture(c)
  return dot
}

function font(weight: number, size: number) {
  const stack =
    getComputedStyle(document.documentElement).getPropertyValue("--font-saira").trim() ||
    "ui-sans-serif, sans-serif"
  return `${weight} ${size}px ${stack}`
}

/**
 * Hologram label: a small title over a large value, with a bracketed
 * frame. Returns the texture and its aspect ratio.
 */
export function labelTexture(title: string, value: string | null, accent: string) {
  const w = 640
  const h = value ? 220 : 130
  const { c, ctx } = canvas(w, h)
  ctx.fillStyle = "rgba(6,10,28,0.72)"
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = accent
  ctx.lineWidth = 5
  const corner = 34
  for (const [x, y, dx, dy] of [
    [4, 4, 1, 1],
    [w - 4, 4, -1, 1],
    [4, h - 4, 1, -1],
    [w - 4, h - 4, -1, -1],
  ]) {
    ctx.beginPath()
    ctx.moveTo(x, y + dy * corner)
    ctx.lineTo(x, y)
    ctx.lineTo(x + dx * corner, y)
    ctx.stroke()
  }
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillStyle = "rgba(230,234,255,0.78)"
  ctx.font = font(560, value ? 46 : 54)
  ctx.fillText(title, w / 2, value ? 62 : h / 2, w - 60)
  if (value) {
    ctx.fillStyle = "#ffffff"
    ctx.shadowColor = accent
    ctx.shadowBlur = 24
    ctx.font = font(720, 84)
    ctx.fillText(value, w / 2, 150, w - 50)
  }
  return { texture: texture(c), aspect: w / h }
}
