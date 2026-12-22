export type Tone = { base: string; glow: string }
const B83 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~'
export const defaultTone: Tone = { base: '#17131a', glow: '#ee9a6a' }

const hsl = (h: number, s: number, l: number) => {
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

const read = (s: string) => {
  let v = 0
  for (const c of s) { const d = B83.indexOf(c); if (d < 0) return NaN; v = v * 83 + d }
  return v
}
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const srgb = (v: number) => { const x = Math.min(1, Math.max(0, v)); return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055 }
const signedSquare = (v: number) => Math.sign(v) * v * v

/** Rozwija blurhash do kilku punktów kadru. */
function samples(hash: string): [number, number, number][] {
  const size = read(hash[0]!)
  const nx = (size % 9) + 1, ny = Math.floor(size / 9) + 1
  if (Number.isNaN(size) || hash.length !== 4 + 2 * nx * ny) return []
  const max = (read(hash[1]!) + 1) / 166
  const dc = read(hash.slice(2, 6))
  const parts = [[(dc >> 16) & 255, (dc >> 8) & 255, dc & 255].map((x) => linear(x / 255))]
  for (let i = 1; i < nx * ny; i++) {
    const v = read(hash.slice(4 + i * 2, 6 + i * 2))
    parts.push([Math.floor(v / 361), Math.floor(v / 19) % 19, v % 19].map((x) => signedSquare((x - 9) / 9) * max))
  }
  if (parts.flat().some(Number.isNaN)) return []
  const out: [number, number, number][] = []
  for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) {
    const rgb: [number, number, number] = [0, 0, 0]
    parts.forEach((c, i) => {
      const basis = Math.cos((Math.PI * (i % nx) * (x + 0.5)) / 8) * Math.cos((Math.PI * Math.floor(i / nx) * (y + 0.5)) / 5)
      for (let k = 0; k < 3; k++) rgb[k]! += c[k]! * basis
    })
    out.push(rgb.map(srgb) as [number, number, number])
  }
  return out
}

/**
 * Jellyfin podaje blurhash każdej grafiki, więc barwę ekranu mamy bez pobierania obrazu.
 * Średnia kadru prawie zawsze jest szara, dlatego bierzemy jego najbardziej nasycony fragment.
 */
export function toneFromBlurhash(hash?: string): Tone {
  let best: [number, number, number] | undefined
  let chroma = 0.07 // poniżej tej różnicy kanałów kadr jest praktycznie czarno-biały
  for (const c of hash && hash.length >= 6 ? samples(hash) : []) {
    const d = Math.max(...c) - Math.min(...c)
    if (d > chroma) [best, chroma] = [c, d]
  }
  if (!best) return defaultTone
  const [r, g, b] = best
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  const h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6
  const s = d / (1 - Math.abs(max + min - 1))
  return { base: hsl(h, Math.min(0.5, 0.15 + s * 0.5), 0.085), glow: hsl(h, Math.min(0.85, 0.45 + s * 0.6), 0.66) }
}
