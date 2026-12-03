export {}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }

  interface YTNamespace {
    Player: new (element: HTMLElement | string, options: YTPlayerOptions) => YTPlayer
    PlayerState: {
      UNSTARTED: -1
      ENDED: 0
      PLAYING: 1
      PAUSED: 2
      BUFFERING: 3
      CUED: 5
    }
  }

  interface YTPlayerOptions {
    videoId?: string
    width?: number | string
    height?: number | string
    playerVars?: Record<string, string | number>
    events?: {
      onReady?: (event: { target: YTPlayer }) => void
      onStateChange?: (event: { data: number; target: YTPlayer }) => void
      onError?: (event: { data: number; target: YTPlayer }) => void
    }
  }

  interface YTPlayer {
    playVideo(): void
    pauseVideo(): void
    seekTo(seconds: number, allowSeekAhead: boolean): void
    getCurrentTime(): number
    getDuration(): number
    getPlayerState(): number
    loadVideoById(videoId: string): void
    cueVideoById(videoId: string): void
    destroy(): void
  }
}
