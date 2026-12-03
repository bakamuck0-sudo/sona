import { useCallback, useEffect, useState } from 'react'
import { searchAudius } from '../lib/audius'
import type { Track } from '../types'

interface AudiusSearchState {
  results: Track[]
  loading: boolean
  error: string | null
}

/** Debounced Audius search; an empty query shows trending tracks. */
export function useAudiusSearch(query: string, enabled: boolean) {
  const [state, setState] = useState<AudiusSearchState>({
    results: [],
    loading: false,
    error: null,
  })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) return

    const trimmed = query.trim()
    const isSearch = trimmed.length >= 2
    let cancelled = false

    const timer = window.setTimeout(
      () => {
        if (cancelled) return
        setState((previous) => ({ ...previous, loading: true, error: null }))
        void searchAudius(trimmed)
          .then((results) => {
            if (!cancelled) setState({ results, loading: false, error: null })
          })
          .catch(() => {
            if (!cancelled) {
              setState({
                results: [],
                loading: false,
                error: 'Audius не ответил. Проверь соединение и попробуй ещё раз.',
              })
            }
          })
      },
      isSearch ? 450 : 0,
    )

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, enabled, attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return { ...state, retry }
}
