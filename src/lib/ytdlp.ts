/**
 * Optional local audio bridge (server/sona_server.py).
 *
 * When VITE_YTDLP_API is set at build/dev time, YouTube tracks are played as
 * audio through the bridge instead of the IFrame player — no ads, but it is a
 * personal/local mode. The public build has no API set and keeps the official
 * player.
 */
const api = (import.meta.env.VITE_YTDLP_API ?? '').trim().replace(/\/+$/, '')
const token = (import.meta.env.VITE_YTDLP_TOKEN ?? '').trim()

export const ytdlpEnabled = api.length > 0

export function ytdlpStreamUrl(videoId: string): string {
  const params = new URLSearchParams({ token })
  return `${api}/stream/${encodeURIComponent(videoId)}?${params.toString()}`
}
