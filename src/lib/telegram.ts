import WebApp from '@twa-dev/sdk'

let initialized = false

/**
 * Boots the Mini App: expands it to full height and locks vertical swipes so
 * the player does not collapse when the user drags inside the app.
 * Safe to call outside Telegram (browser preview) — every call is guarded.
 */
export function initTelegram(): void {
  if (initialized) return
  initialized = true

  try {
    WebApp.ready()
    WebApp.expand()
    WebApp.disableVerticalSwipes()

    // Keep the Telegram chrome in sync with the app's dark glass look.
    if (WebApp.setHeaderColor) WebApp.setHeaderColor('#000000')
    if (WebApp.setBackgroundColor) WebApp.setBackgroundColor('#000000')
    if (WebApp.setBottomBarColor) WebApp.setBottomBarColor('#000000')
  } catch {
    // Not running inside Telegram (plain browser) — ignore.
  }
}

type HapticStyle = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'

export const haptic = {
  tap(): void {
    try {
      WebApp.HapticFeedback.impactOccurred('light')
    } catch {
      /* noop */
    }
  },
  impact(style: HapticStyle = 'medium'): void {
    try {
      WebApp.HapticFeedback.impactOccurred(style)
    } catch {
      /* noop */
    }
  },
  success(): void {
    try {
      WebApp.HapticFeedback.notificationOccurred('success')
    } catch {
      /* noop */
    }
  },
  selection(): void {
    try {
      WebApp.HapticFeedback.selectionChanged()
    } catch {
      /* noop */
    }
  },
}

export { WebApp }
