import { clamp } from './format'

export type Palette = [string, string, string]

function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100
  const lig = l / 100
  const c = (1 - Math.abs(2 * lig - 1)) * sat
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = lig - c / 2
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x]
  return toHex((r + m) * 255, (g + m) * 255, (b + m) * 255)
}

/**
 * Deterministic accent palette for remote covers we cannot analyze (or before
 * the image loads). Keeps the ambient background distinct per track.
 */
export function paletteFromSeed(seed: string): Palette {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 360
  }
  return [
    hslToHex(hash, 64, 54),
    hslToHex((hash + 62) % 360, 72, 44),
    hslToHex((hash + 205) % 360, 58, 30),
  ]
}

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`
}

/**
 * Extracts three vivid accent colors from a cover image by bucketing its
 * pixels and scoring buckets by saturation and frequency.
 * Resolves to `null` when the image cannot be read (CORS, decode error).
 */
export function extractPalette(src: string): Promise<Palette | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') return resolve(null)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'

    const fail = () => resolve(null)

    img.onerror = fail
    img.onload = () => {
      try {
        const size = 64
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return fail()
        ctx.drawImage(img, 0, 0, size, size)
        const { data } = ctx.getImageData(0, 0, size, size)

        type Bucket = { r: number; g: number; b: number; n: number; sat: number }
        const buckets = new Map<number, Bucket>()

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3]
          if (a < 200) continue
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const sat = max === 0 ? 0 : (max - min) / max
          const lum = (r + g + b) / 3
          if (lum < 18 || lum > 245) continue

          // Quantize to a 5-bit cube per channel.
          const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
          const bucket = buckets.get(key)
          if (bucket) {
            bucket.r += r
            bucket.g += g
            bucket.b += b
            bucket.n += 1
            bucket.sat += sat
          } else {
            buckets.set(key, { r, g, b, n: 1, sat })
          }
        }

        const ranked = [...buckets.values()]
          .filter((bucket) => bucket.n > 6)
          .map((bucket) => {
            const r = bucket.r / bucket.n
            const g = bucket.g / bucket.n
            const b = bucket.b / bucket.n
            const max = Math.max(r, g, b)
            const min = Math.min(r, g, b)
            const sat = max === 0 ? 0 : (max - min) / max
            const lum = (r + g + b) / 3
            // Favor saturated, mid-bright colors; slight bonus for frequency.
            const score = sat * 2 + (1 - Math.abs(lum - 130) / 130) + Math.min(bucket.n, 120) / 600
            return { r, g, b, score }
          })
          .sort((a, b) => b.score - a.score)

        if (ranked.length === 0) return fail()

        const picked: Palette = [0, 1, 2].map((index) => {
          const c = ranked[Math.min(index, ranked.length - 1)]
          return toHex(c.r, c.g, c.b)
        }) as Palette

        // Make sure the three accents are visually distinct.
        if (ranked.length > 1 && picked[0] === picked[1]) {
          const alt = ranked[1]
          picked[1] = toHex(alt.r, alt.g, alt.b)
        }
        resolve(picked)
      } catch {
        fail()
      }
    }

    img.src = src
  })
}
