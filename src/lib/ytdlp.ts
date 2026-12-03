/**
 * Optional local audio bridge (server/sona_server.py).
 *
 * When VITE_YTDLP_API is set at build/dev time, YouTube tracks are played as
 * audio through the bridge instead of the IFrame player — no ads, but it is a
 * personal/local mode. The public build has no API set and keeps the official
 * player.
 */
const configured = (import.meta.env.VITE_YTDLP_API ?? '').trim()
const token = (import.meta.env.VITE_YTDLP_TOKEN ?? '').trim()

// "origin" means the app and the bridge share a host (the phone tunnel), so
// stream URLs are built from the current page origin at runtime.
const api =
  configured === 'origin'
    ? typeof window !== 'undefined'
      ? window.location.origin
      : ''
    : configured.replace(/\/+$/, '')

export const ytdlpEnabled = configured.length > 0

export function ytdlpStreamUrl(videoId: string): string {
  const params = new URLSearchParams({ token })
  return `${api}/stream/${encodeURIComponent(videoId)}?${params.toString()}`
}

const warmed = new Set<string>()

/** Ask the bridge to resolve a video in advance (fills its URL cache). */
export function warmTrack(videoId: string): void {
  if (!ytdlpEnabled || warmed.has(videoId)) return
  warmed.add(videoId)
  const params = new URLSearchParams({ token })
  void fetch(`${api}/warm/${encodeURIComponent(videoId)}?${params.toString()}`)
    .then((response) => {
      if (!response.ok) warmed.delete(videoId)
    })
    .catch(() => {
      warmed.delete(videoId)
    })
}
