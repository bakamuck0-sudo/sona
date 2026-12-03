export type MusicSource = 'youtube' | 'soundcloud'

export interface Track {
  id: string
  title: string
  artist: string
  album: string
  source: MusicSource
  /** Track length in seconds. */
  duration: number
  /** Square cover image (data URI or URL). */
  cover: string
  /** Fallback accent palette used before/without image analysis. */
  palette: [string, string, string]
  year: number
  /** YouTube video id — when present, playback goes through the official IFrame player. */
  videoId?: string
  /** Bundled demo track with simulated playback (no real audio). */
  demo?: boolean
  /** Canonical page on the source platform. */
  permalink?: string
}

export const SOURCE_LABEL: Record<MusicSource, string> = {
  youtube: 'YouTube Music',
  soundcloud: 'SoundCloud',
}
