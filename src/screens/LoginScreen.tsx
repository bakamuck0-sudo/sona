import { useEffect, useRef, useState } from 'react'
import { Bot, Check, Clipboard, Loader2, LogIn } from 'lucide-react'
import { haptic } from '../lib/telegram'
import { useAuth } from '../state/AuthContext'

export function LoginScreen() {
  const { pending, error, startLogin } = useAuth()
  const [copied, setCopied] = useState(false)
  const startedRef = useRef(false)

  useEffect(() => {
    if (!pending && !startedRef.current) {
      startedRef.current = true
      void startLogin()
    }
  }, [pending, startLogin])

  const openBot = () => {
    if (!pending) return
    haptic.tap()
    window.open(pending.url, '_blank', 'noopener,noreferrer')
  }

  const copyCode = async () => {
    if (!pending) return
    haptic.tap()
    try {
      await navigator.clipboard.writeText(pending.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard may be blocked */
    }
  }

  return (
    <div className="scroll-area h-full px-5 pt-[calc(env(safe-area-inset-top)+24px)]">
      <div className="mx-auto flex min-h-full w-full max-w-[420px] flex-col items-center justify-center pb-10 text-center">
        <div className="glass w-full rounded-[28px] border border-white/10 px-6 py-8">
          <div className="flex items-center justify-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff8a6b]" />
            <span className="eyebrow">Sona</span>
          </div>

          <h1 className="mt-4 text-[26px] font-semibold leading-tight tracking-[-0.03em] text-white">
            Доступ по Telegram
          </h1>
          <p className="mt-2 text-[12.5px] leading-relaxed text-white/45">
            Личная сборка. Войти могут только Telegram ID из списка.
          </p>

          {pending ? (
            <>
              <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35">
                Код входа
              </p>
              <div className="mt-2 font-mono text-[34px] font-semibold tracking-[0.18em] text-white">
                {pending.code}
              </div>

              <button
                type="button"
                onClick={openBot}
                className="press mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[13.5px] font-semibold text-black"
              >
                <Bot className="h-4 w-4" />
                Открыть @{pending.bot}
              </button>

              <button
                type="button"
                onClick={() => void copyCode()}
                className="press mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] text-[12px] font-medium text-white/70"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Clipboard className="h-3.5 w-3.5 opacity-60" />
                )}
                {copied ? 'Скопировано' : 'Скопировать код'}
              </button>

              <p className="mt-4 text-[11px] leading-relaxed text-white/35">
                В боте отправь{' '}
                <span className="text-white/60">/start login_{pending.code}</span>{' '}
                или просто нажми кнопку выше. Как только бот подтвердит, приложение
                откроется само.
              </p>

              <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-white/40">
                <Loader2 className="h-3 w-3 animate-spin" />
                Ждём подтверждения…
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void startLogin()}
              className="press mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[13.5px] font-semibold text-black"
            >
              <LogIn className="h-4 w-4" />
              Получить код
            </button>
          )}

          {error && (
            <p className="mt-4 text-[11.5px] leading-relaxed text-rose-300/80">{error}</p>
          )}
        </div>

        <p className="mt-5 text-[10.5px] text-white/25">
          Нет доступа? Попроси владельца добавить твой ID в боте.
        </p>
      </div>
    </div>
  )
}
