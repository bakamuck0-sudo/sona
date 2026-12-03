import type { Palette } from '../lib/palette'

/** #rrggbb (or #rgb) -> rgba() string. Falls back to white on bad input. */
export function withAlpha(hex: string, alpha: number): string {
  const raw = hex.trim().replace('#', '')
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((char) => char + char)
          .join('')
      : raw
  if (full.length !== 6 || !/^[0-9a-f]{6}$/i.test(full)) {
    return `rgba(255, 255, 255, ${alpha})`
  }
  const r = Number.parseInt(full.slice(0, 2), 16)
  const g = Number.parseInt(full.slice(2, 4), 16)
  const b = Number.parseInt(full.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function channels(hex: string): [number, number, number] {
  const raw = hex.trim().replace('#', '')
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((char) => char + char)
          .join('')
      : raw
  if (full.length !== 6 || !/^[0-9a-f]{6}$/i.test(full)) return [255, 255, 255]
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ]
}

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0'))
    .join('')}`
}

/** Perceived brightness, 0..1. */
function brightness(hex: string): number {
  const [r, g, b] = channels(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

function towardWhite(hex: string, amount: number): string {
  const [r, g, b] = channels(hex)
  return toHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount)
}

/**
 * Picks the most usable accent from a cover palette: the brightest color,
 * lifted toward white when the cover is too dark for small type and icons.
 */
export function accentOf(palette: Palette): string {
  const ranked = [...palette].sort((a, b) => brightness(b) - brightness(a))
  const base = ranked[0] ?? '#ffffff'
  const level = brightness(base)
  if (level >= 0.62) return base
  return towardWhite(base, Math.min(0.7, (0.62 - level) / Math.max(0.38, 1 - level)))
}

/** Russian plural form: plural(3, ['трек', 'трека', 'треков']). */
export function plural(count: number, forms: [string, string, string]): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1]
  return forms[2]
}
