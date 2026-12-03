import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // Relative base keeps the build portable: works at a domain root and under
  // a GitHub Pages project path (/sona/) without extra configuration.
  base: mode === 'production' ? './' : '/',
  // Allow HTTPS tunnels (cloudflared/ngrok) to reach the local preview.
  preview: { allowedHosts: true },
}))
