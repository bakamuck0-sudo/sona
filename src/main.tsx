import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { initTelegram } from './lib/telegram'
import { AuthProvider } from './state/AuthContext'
import { LibraryProvider } from './state/LibraryContext'
import { PlayerProvider } from './state/PlayerContext'

initTelegram()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LibraryProvider>
      <AuthProvider>
        <PlayerProvider>
          <App />
        </PlayerProvider>
      </AuthProvider>
    </LibraryProvider>
  </StrictMode>,
)
