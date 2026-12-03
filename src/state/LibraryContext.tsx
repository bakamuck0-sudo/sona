import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { findTrack } from '../data/tracks'
import type { Track } from '../types'

const STORAGE_KEY = 'sona.library.v3'
const LEGACY_KEY = 'sona.library.v2'

interface LibraryApi {
  likedIds: string[]
  likedTracks: Track[]
  isLiked: (id: string) => boolean
  toggleLike: (track: Track) => void
  clear: () => void
}

const LibraryContext = createContext<LibraryApi | null>(null)

function isTrack(value: unknown): value is Track {
  if (!value || typeof value !== 'object') return false
  const track = value as Partial<Track>
  return (
    typeof track.id === 'string' &&
    typeof track.title === 'string' &&
    typeof track.artist === 'string' &&
    typeof track.cover === 'string' &&
    typeof track.duration === 'number' &&
    (track.source === 'youtube' || track.source === 'soundcloud' || track.source === 'audius') &&
    Array.isArray(track.palette)
  )
}

function readStored(): Track[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.filter(isTrack)
    }

    // Migrate the old id-only library to full track objects.
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const ids: unknown = JSON.parse(legacy)
      if (Array.isArray(ids)) {
        return ids
          .map((id) => (typeof id === 'string' ? findTrack(id) : undefined))
          .filter((track): track is Track => Boolean(track))
      }
    }
  } catch {
    /* corrupted storage — start empty */
  }
  return []
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [likedTracks, setLikedTracks] = useState<Track[]>(readStored)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(likedTracks))
    } catch {
      /* storage may be unavailable — ignore */
    }
  }, [likedTracks])

  const isLiked = useCallback(
    (id: string) => likedTracks.some((track) => track.id === id),
    [likedTracks],
  )

  const toggleLike = useCallback((track: Track) => {
    setLikedTracks((tracks) =>
      tracks.some((item) => item.id === track.id)
        ? tracks.filter((item) => item.id !== track.id)
        : [track, ...tracks],
    )
  }, [])

  const clear = useCallback(() => setLikedTracks([]), [])

  const likedIds = useMemo(() => likedTracks.map((track) => track.id), [likedTracks])

  const value = useMemo<LibraryApi>(
    () => ({ likedIds, likedTracks, isLiked, toggleLike, clear }),
    [likedIds, likedTracks, isLiked, toggleLike, clear],
  )

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary(): LibraryApi {
  const context = useContext(LibraryContext)
  if (!context) throw new Error('useLibrary must be used inside <LibraryProvider>')
  return context
}
