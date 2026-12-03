import { useCallback, useEffect, useState } from 'react'
import { searchYouTube } from '../lib/youtubeSearch'
import type { Track } from '../types'

interface YouTubeSearchState {
  results: Track[]
  loading: boolean
  error: string | null
}

/** Debounced live search over YouTube (via public Piped instances). */
export function useYouTubeSearch(query: string, enabled = true) {
  const [state, setState] = useState<YouTubeSearchState>({
    results: [],
    loading: false,
    error: null,
  })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) return
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setState({ results: [], loading: false, error: null })
      return
    }

    let cancelled = false
    const timer = window.setTimeout(() => {
      if (cancelled) return
      setState((previous) => ({ ...previous, loading: true, error: null }))
      void searchYouTube(trimmed)
        .then((results) => {
          if (!cancelled) setState({ results, loading: false, error: null })
        })
        .catch(() => {
          if (!cancelled) {
            setState({
              results: [],
              loading: false,
              error: 'YouTube временно недоступен. Попробуй ещё раз.',
            })
          }
        })
    }, 450)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, enabled, attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return { ...state, retry }
}
