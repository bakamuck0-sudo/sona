import type { Track } from '../types'
import { paletteFromSeed, type Palette } from './palette'

const APP_NAME = 'sona-miniapp'
const BASE = 'https://api.audius.co/v1'
const CACHE_LIMIT = 30
const cache = new Map<string, Track[]>()

interface AudiusUser {
  name?: string
  handle?: string
}

interface AudiusTrack {
  id?: string
  title?: string
  duration?: number
  genre?: string
  release_date?: string
  permalink?: string
  is_streamable?: boolean
  is_delete?: boolean
  is_stream_gated?: boolean
  artwork?: Record<string, string> | null
  user?: AudiusUser
}

function fallbackCover(palette: Palette): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/></linearGradient></defs><rect width="640" height="640" fill="url(#g)"/><circle cx="430" cy="210" r="170" fill="${palette[2]}" opacity="0.35"/><circle cx="210" cy="460" r="220" fill="#fff" opacity="0.12"/><circle cx="320" cy="320" r="170" fill="none" stroke="#fff" stroke-opacity="0.18"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function mapTrack(item: AudiusTrack): Track | null {
  if (!item.id || !item.title) return null
  if (item.is_delete || item.is_stream_gated || item.is_streamable === false) return null

  const duration = Math.round(item.duration ?? 0)
  if (duration <= 0) return null

  const palette = paletteFromSeed(item.id)
  const year = item.release_date ? Number(item.release_date.slice(0, 4)) : 0
  const permalink = item.permalink
    ? `https://audius.co${item.permalink.startsWith('/') ? '' : '/'}${item.permalink}`
    : undefined

  return {
    id: `audius:${item.id}`,
    title: item.title,
    artist: item.user?.name?.trim() || item.user?.handle || 'Audius',
    album: item.genre?.trim() || '',
    source: 'audius',
    duration,
    cover:
      item.artwork?.['480x480'] ||
      item.artwork?.['150x150'] ||
      fallbackCover(palette),
    palette,
    year: Number.isFinite(year) ? year : 0,
    audiusId: item.id,
    demo: false,
    permalink,
  }
}

async function request(path: string): Promise<Track[]> {
  const response = await fetch(`${BASE}${path}${path.includes('?') ? '&' : '?'}app_name=${APP_NAME}`)
  if (!response.ok) throw new Error(`Audius HTTP ${response.status}`)

  const payload: unknown = await response.json()
  const data =
    payload && typeof payload === 'object' ? (payload as { data?: unknown }).data : undefined
  if (!Array.isArray(data)) throw new Error('Audius: unexpected response')

  return data
    .map((item) => mapTrack(item as AudiusTrack))
    .filter((track): track is Track => track !== null)
}

function remember(key: string, tracks: Track[]): Track[] {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest) cache.delete(oldest)
  }
  cache.set(key, tracks)
  return tracks
}

export async function searchAudius(query: string): Promise<Track[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return trendingAudius()

  const key = `q:${trimmed.toLowerCase()}`
  const cached = cache.get(key)
  if (cached) return cached

  const tracks = await request(`/tracks/search?query=${encodeURIComponent(trimmed)}&limit=20`)
  return remember(key, tracks)
}

export async function trendingAudius(): Promise<Track[]> {
  const cached = cache.get('trending')
  if (cached) return cached

  const tracks = await request('/tracks/trending?limit=20')
  return remember('trending', tracks)
}

export function audiusStreamUrl(id: string): string {
  return `${BASE}/tracks/${encodeURIComponent(id)}/stream?app_name=${APP_NAME}`
}
