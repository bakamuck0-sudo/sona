/**
 * Optional local bridge (server/sona_server.py).
 *
 * When VITE_YTDLP_API is set, the app talks to the phone bridge. "origin"
 * means the bridge and the PWA share a host, so URLs use the page origin.
 * Access is session-based: the token is issued by the Telegram bot login.
 */
const configured = (import.meta.env.VITE_YTDLP_API ?? '').trim()

const api =
  configured === 'origin'
    ? typeof window !== 'undefined'
      ? window.location.origin
      : ''
    : configured.replace(/\/+$/, '')

export const ytdlpEnabled = configured.length > 0

let sessionToken = ''

export function apiBase(): string {
  return api
}

export function setSessionToken(token: string): void {
  sessionToken = token
}

export function ytdlpStreamUrl(videoId: string): string {
  const params = new URLSearchParams({ session: sessionToken })
  return `${api}/stream/${encodeURIComponent(videoId)}?${params.toString()}`
}

const warmed = new Set<string>()

/** Ask the bridge to resolve a video in advance (fills its URL cache). */
export function warmTrack(videoId: string): void {
  if (!ytdlpEnabled || !sessionToken || warmed.has(videoId)) return
  warmed.add(videoId)
  const params = new URLSearchParams({ session: sessionToken })
  void fetch(`${api}/warm/${encodeURIComponent(videoId)}?${params.toString()}`)
    .then((response) => {
      if (!response.ok) warmed.delete(videoId)
    })
    .catch(() => {
      warmed.delete(videoId)
    })
}
