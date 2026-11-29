// Generates the PWA icons (PNG) from the same geometry as public/favicon.svg:
// an amber wave on an ebony ground. Dependency-free: rasterises with signed distances
// and encodes PNG with node:zlib. Run with `npm run icons`.
import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const EBONY = [0x1c, 0x14, 0x11]
const GLOW = [0xc7, 0x7a, 0x2a]
const AMBER = [0xf0, 0xa6, 0x47]

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const clamp01 = (v) => Math.max(0, Math.min(1, v))
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

/** Distance to a rounded square of half-size h and radius r centred at c. */
function roundedRectDistance(x, y, c, h, r) {
  const qx = Math.abs(x - c) - (h - r)
  const qy = Math.abs(y - c) - (h - r)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

/**
 * @param size  output pixels
 * @param maskable  full-bleed ground with the wave inside the 80 % safe zone
 */
function drawIcon(size, { maskable = false } = {}) {
  const s = size / 32 // favicon units → pixels
  const scale = maskable ? 0.72 : 1 // keep the wave inside the safe zone
  const c = size / 2
  // Wave: 1.5 periods from x=4 to x=28 (favicon units), amplitude 5, centred.
  const pts = []
  for (let i = 0; i <= 600; i++) {
    const u = i / 600
    const fx = 4 + 24 * u
    const fy = 16 - 5 * Math.sin(u * 3 * Math.PI)
    pts.push([c + (fx - 16) * s * scale, c + (fy - 16) * s * scale])
  }
  const halfWidth = 1.35 * s * scale
  const rgba = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5
      const py = y + 0.5
      // Ground with a soft amber glow from the top right.
      const glow = clamp01(1 - Math.hypot(px - size * 0.85, py - size * 0.1) / (size * 0.9)) * 0.35
      let color = mix(EBONY, GLOW, glow)
      let alpha = 1
      if (!maskable) {
        const d = roundedRectDistance(px, py, c, size / 2, size * 0.22)
        alpha = clamp01(0.5 - d)
      }
      // Wave stroke, anti-aliased by distance to the polyline samples.
      let best = Infinity
      for (let i = 0; i < pts.length; i += 2) {
        const dx = px - pts[i][0]
        const dy = py - pts[i][1]
        const d2 = dx * dx + dy * dy
        if (d2 < best) best = d2
      }
      const cover = clamp01(halfWidth + 0.5 - Math.sqrt(best))
      color = mix(color, AMBER, cover)
      const o = (y * size + x) * 4
      rgba[o] = Math.round(color[0])
      rgba[o + 1] = Math.round(color[1])
      rgba[o + 2] = Math.round(color[2])
      rgba[o + 3] = Math.round(alpha * 255)
    }
  }
  return encodePng(size, rgba)
}

mkdirSync('public/icons', { recursive: true })
const outputs = [
  ['public/icons/icon-192.png', 192, {}],
  ['public/icons/icon-512.png', 512, {}],
  ['public/icons/icon-maskable-512.png', 512, { maskable: true }],
  ['public/icons/apple-touch-icon.png', 180, { maskable: true }],
]
for (const [path, size, opts] of outputs) {
  writeFileSync(path, drawIcon(size, opts))
  console.log('wrote', path)
}
