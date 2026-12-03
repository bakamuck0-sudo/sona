import { useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { AmbientBackground } from './components/AmbientBackground'
import { MiniPlayer } from './components/MiniPlayer'
import { TabBar } from './components/TabBar'
import type { TabId } from './components/nav'
import { haptic } from './lib/telegram'
import { ytdlpEnabled } from './lib/ytdlp'
import { useAuth } from './state/AuthContext'
import { usePlayer } from './state/PlayerContext'
import { LibraryScreen } from './screens/LibraryScreen'
import { LoginScreen } from './screens/LoginScreen'
import { PlayerScreen } from './screens/PlayerScreen'
import { SearchScreen } from './screens/SearchScreen'

interface PanelProps {
  active: boolean
  children: ReactNode
}

/** Screens stay mounted so search text and scroll position survive tab hops. */
function Panel({ active, children }: PanelProps) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: active ? 1 : 0, y: active ? 0 : 10 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      aria-hidden={!active}
      inert={!active}
      className="absolute inset-0"
      style={{ pointerEvents: active ? 'auto' : 'none' }}
    >
      {children}
    </motion.div>
  )
}

function AuthSplash() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-white/40">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-[12px]">Проверяем доступ…</span>
      </div>
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState<TabId>('search')
  const { hasStarted } = usePlayer()
  const { status } = useAuth()
  const requiresAuth = ytdlpEnabled
  const authenticated = !requiresAuth || status === 'authenticated'

  const goTo = (nextTab: TabId) => {
    if (nextTab === tab) return
    haptic.selection()
    setTab(nextTab)
  }

  // Keep the mini player visible after a pause so the user can resume it.
  const showMiniPlayer = tab !== 'player' && hasStarted

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-x-0 top-0 flex h-screen select-none flex-col overflow-hidden bg-[#050506] text-white">
        <AmbientBackground />

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          {authenticated ? (
            <>
              <main className="relative min-h-0 flex-1">
                <Panel active={tab === 'search'}>
                  <SearchScreen onOpenPlayer={() => goTo('player')} />
                </Panel>
                <Panel active={tab === 'player'}>
                  <PlayerScreen />
                </Panel>
                <Panel active={tab === 'library'}>
                  <LibraryScreen onGoSearch={() => goTo('search')} />
                </Panel>
              </main>

              <div className="relative z-20 shrink-0 pb-[calc(env(safe-area-inset-bottom)+8px)]">
                <AnimatePresence initial={false}>
                  {showMiniPlayer && (
                    <MiniPlayer key="mini-player" onOpen={() => goTo('player')} />
                  )}
                </AnimatePresence>
                <TabBar active={tab} onChange={goTo} />
              </div>
            </>
          ) : status === 'loading' ? (
            <AuthSplash />
          ) : (
            <LoginScreen />
          )}
        </div>
      </div>
    </MotionConfig>
  )
}
