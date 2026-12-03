let apiPromise: Promise<void> | null = null

/** Loads the official YouTube IFrame API once. */
export function loadYouTubeApi(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube API is browser-only'))
  }
  if (window.YT?.Player) return Promise.resolve()
  if (apiPromise) return apiPromise

  apiPromise = new Promise<void>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve()
    }

    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => {
      apiPromise = null
      reject(new Error('Не удалось загрузить YouTube'))
    }
    document.head.appendChild(script)

    window.setTimeout(() => {
      if (!window.YT?.Player) {
        apiPromise = null
        reject(new Error('YouTube не отвечает'))
      }
    }, 15000)
  })

  return apiPromise
}

interface CreateOptions {
  videoId: string
  onReady?: (player: YTPlayer) => void
  onStateChange?: (state: number) => void
  onError?: (code: number) => void
}

/** Creates a visible YouTube player inside `host` (the host element is replaced by an iframe). */
export async function createYouTubePlayer(
  host: HTMLElement,
  options: CreateOptions,
): Promise<YTPlayer> {
  await loadYouTubeApi()
  const namespace = window.YT
  if (!namespace?.Player) throw new Error('YouTube API недоступен')

  return new namespace.Player(host, {
    videoId: options.videoId,
    width: '100%',
    height: '100%',
    playerVars: {
      autoplay: 0,
      controls: 1,
      playsinline: 1,
      rel: 0,
      origin: window.location.origin,
      enablejsapi: 1,
    },
    events: {
      onReady: (event) => options.onReady?.(event.target),
      onStateChange: (event) => options.onStateChange?.(event.data),
      onError: (event) => options.onError?.(event.data),
    },
  })
}
