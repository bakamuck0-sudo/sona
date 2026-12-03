import { useEffect, useState } from 'react'
import { searchTracks } from '../data/tracks'
import type { MusicSource, Track } from '../types'

interface SearchResult {
  results: Track[]
  loading: boolean
}

/** Debounced mock search with a small artificial latency for realistic UI states. */
export function useTrackSearch(query: string, source: MusicSource): SearchResult {
  const [results, setResults] = useState<Track[]>(() => searchTracks('', source))
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const delay = query.trim() ? 320 : 120
    const timer = window.setTimeout(() => {
      if (cancelled) return
      setResults(searchTracks(query, source))
      setLoading(false)
    }, delay)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, source])

  return { results, loading }
}
