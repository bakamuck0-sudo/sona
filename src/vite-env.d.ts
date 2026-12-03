/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Local bridge origin, e.g. http://127.0.0.1:8787, or "origin". */
  readonly VITE_YTDLP_API?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
