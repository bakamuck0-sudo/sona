import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { apiBase, setSessionToken, ytdlpEnabled } from '../lib/ytdlp'

export interface AuthUser {
  id: number
}

export interface PendingLogin {
  code: string
  url: string
  bot: string
}

type AuthStatus = 'loading' | 'anonymous' | 'authenticated'

interface AuthApi {
  status: AuthStatus
  user: AuthUser | null
  pending: PendingLogin | null
  error: string | null
  startLogin: () => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthApi | null>(null)
const SESSION_KEY = 'sona.session'
const PENDING_KEY = 'sona.pending'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(
    ytdlpEnabled ? 'loading' : 'authenticated',
  )
  const [user, setUser] = useState<AuthUser | null>(null)
  const [pending, setPending] = useState<PendingLogin | null>(null)
  const [error, setError] = useState<string | null>(null)

  const pendingRef = useRef<PendingLogin | null>(null)
  const pollRef = useRef<number | null>(null)

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [])

  const clearPending = useCallback(() => {
    pendingRef.current = null
    setPending(null)
    try {
      sessionStorage.removeItem(PENDING_KEY)
    } catch {
      /* ignore */
    }
    stopPolling()
  }, [stopPolling])

  const completeLogin = useCallback(
    (session: string, nextUser: AuthUser) => {
      try {
        localStorage.setItem(SESSION_KEY, session)
      } catch {
        /* ignore */
      }
      setSessionToken(session)
      setUser(nextUser)
      setStatus('authenticated')
      setError(null)
      clearPending()
    },
    [clearPending],
  )

  const poll = useCallback(async () => {
    const current = pendingRef.current
    if (!current) return
    try {
      const response = await fetch(
        `${apiBase()}/auth/status?code=${encodeURIComponent(current.code)}`,
      )
      if (!response.ok) return
      const data = (await response.json()) as {
        status?: string
        session?: string
        user?: AuthUser
      }

      if (data.status === 'approved' && data.session && data.user) {
        completeLogin(data.session, data.user)
      } else if (data.status === 'denied') {
        setError('Доступ запрещён. Попроси владельца добавить твой Telegram ID.')
        setStatus('anonymous')
        clearPending()
      } else if (data.status === 'expired') {
        setError('Код истёк. Получи новый.')
        setStatus('anonymous')
        clearPending()
      }
    } catch {
      /* network hiccup — keep polling */
    }
  }, [clearPending, completeLogin])

  const startLogin = useCallback(async () => {
    setError(null)
    stopPolling()
    try {
      const response = await fetch(`${apiBase()}/auth/request`)
      if (!response.ok) throw new Error('request failed')
      const data = (await response.json()) as {
        code: string
        url: string
        bot: string
      }
      const nextPending: PendingLogin = {
        code: data.code,
        url: data.url,
        bot: data.bot,
      }
      pendingRef.current = nextPending
      setPending(nextPending)
      setStatus('anonymous')
      try {
        sessionStorage.setItem(PENDING_KEY, JSON.stringify(nextPending))
      } catch {
        /* ignore */
      }
      pollRef.current = window.setInterval(() => void poll(), 2000)
      void poll()
    } catch {
      setError('Не удалось получить код. Попробуй ещё раз.')
    }
  }, [poll, stopPolling])

  useEffect(() => {
    if (!ytdlpEnabled) return
    let cancelled = false

    let saved: string | null = null
    try {
      saved = localStorage.getItem(SESSION_KEY)
    } catch {
      /* ignore */
    }

    if (saved) {
      void fetch(`${apiBase()}/auth/me?session=${encodeURIComponent(saved)}`)
        .then(async (response) => {
          if (!response.ok) throw new Error('invalid session')
          const data = (await response.json()) as { user: AuthUser }
          if (cancelled) return
          setSessionToken(saved as string)
          setUser(data.user)
          setStatus('authenticated')
        })
        .catch(() => {
          if (cancelled) return
          try {
            localStorage.removeItem(SESSION_KEY)
          } catch {
            /* ignore */
          }
          setSessionToken('')
          setStatus('anonymous')
        })
    } else {
      setStatus('anonymous')
    }

    try {
      const raw = sessionStorage.getItem(PENDING_KEY)
      if (raw) {
        const nextPending = JSON.parse(raw) as PendingLogin
        if (nextPending?.code && nextPending?.url) {
          pendingRef.current = nextPending
          setPending(nextPending)
          pollRef.current = window.setInterval(() => void poll(), 2000)
          void poll()
        }
      }
    } catch {
      /* ignore */
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') void poll()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      stopPolling()
    }
  }, [poll, stopPolling])

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(PENDING_KEY)
    } catch {
      /* ignore */
    }
    setSessionToken('')
    setUser(null)
    setStatus('anonymous')
    setError(null)
    clearPending()
  }, [clearPending])

  return (
    <AuthContext.Provider
      value={{ status, user, pending, error, startLogin, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthApi {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
