import type { Track } from '../types'
import { paletteFromSeed } from './palette'

/**
 * Unofficial demo search: public Piped instances proxy YouTube search and
 * expose CORS. This is a prototype convenience — Piped instances are
 * community-run and can disappear, and using them is outside YouTube's
 * official API terms. Playback itself stays on the official IFrame player.
 */
const HOSTS = [
  'https://api.piped.private.coffee',
  'https://pipedapi.ducks.party',
  'https://pipedapi.leptons.xyz',
]

const CACHE_LIMIT = 40
const cache = new Map<string, Track[]>()

interface PipedItem {
  url?: string
  type?: string
  title?: string
  uploaderName?: string
  duration?: number
  isShort?: boolean
}

function videoIdFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url, 'https://www.youtube.com')
    const id = parsed.searchParams.get('v')
    return id && /^[\w-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}

function mapItem(item: PipedItem): Track | null {
  if (!item.url || item.type !== 'stream' || item.isShort) return null
  const videoId = videoIdFromUrl(item.url)
  const duration = Math.round(item.duration ?? 0)
  if (!videoId || duration <= 0) return null

  const artist = item.uploaderName?.trim() || 'YouTube'
  return {
    id: `yt:${videoId}`,
    title: item.title?.trim() || 'Без названия',
    artist,
    album: '',
    source: 'youtube',
    duration,
    cover: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    palette: paletteFromSeed(videoId),
    year: 0,
    videoId,
    demo: false,
    permalink: `https://music.youtube.com/watch?v=${videoId}`,
  }
}

export async function searchYouTube(query: string): Promise<Track[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  const cacheKey = trimmed.toLowerCase()
  const cached = cache.get(cacheKey)
  if (cached) return cached

  let lastError: unknown = null

  for (const host of HOSTS) {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 8000)
    try {
      const response = await fetch(
        `${host}/search?q=${encodeURIComponent(trimmed)}&filter=music_songs`,
        { signal: controller.signal },
      )
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const payload: unknown = await response.json()
      const items =
        payload && typeof payload === 'object' && Array.isArray((payload as { items?: unknown }).items)
          ? ((payload as { items: PipedItem[] }).items)
          : []

      const tracks = items.map(mapItem).filter((track): track is Track => track !== null)
      if (tracks.length === 0) throw new Error('empty result')

      if (cache.size >= CACHE_LIMIT) {
        const oldest = cache.keys().next().value
        if (oldest) cache.delete(oldest)
      }
      cache.set(cacheKey, tracks)
      return tracks
    } catch (error) {
      lastError = error
    } finally {
      window.clearTimeout(timer)
    }
  }

  throw lastError instanceof Error ? lastError : new Error('YouTube search failed')
}
