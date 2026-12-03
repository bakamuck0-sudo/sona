/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Local yt-dlp bridge origin, e.g. http://127.0.0.1:8787. Empty = official player. */
  readonly VITE_YTDLP_API?: string
  readonly VITE_YTDLP_TOKEN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
