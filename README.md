# Sona — Telegram Mini App

Минималистичный музыкальный плеер в стиле Apple Music / Spotify: матовое стекло,
ambient-градиент под обложку текущего трека и три экрана в нижней навигации.
YouTube работает по-настоящему: живой поиск + воспроизведение через официальный
IFrame-плеер. SoundCloud пока в демо-режиме.

**Стек:** React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · framer-motion · lucide-react · [@twa-dev/sdk](https://github.com/twa-dev/SDK)

**Live:** https://bakamuck0-sudo.github.io/sona/

## Запуск

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc -b && vite build → dist/
npm run preview    # локальный предпросмотр production-сборки
```

> YouTube блокирует встраивание с `http://localhost` (ошибка 150). Поиск и интерфейс
> локально работают, но видео запускается только на HTTPS-домене — проверяйте
> на деплое или через HTTPS-туннель.

## Telegram

Инициализация лежит в `src/lib/telegram.ts` и вызывается до рендера в `src/main.tsx`:

```ts
WebApp.ready()
WebApp.expand()
WebApp.disableVerticalSwipes() // плеер не сворачивается при свайпе вниз
```

Дополнительно синхронизируются цвета шапки/фона Telegram и подключена тактильная
отдача (`haptic.tap / impact / selection / success`).

Чтобы открыть приложение в Telegram:

1. Задеплойте `dist/` на HTTPS-хостинг.
2. В [@BotFather](https://t.me/BotFather): `/newapp` (или `/setmenubutton`) → URL приложения.
3. Откройте Mini App из бота.

## Деплой

GitHub Pages: **https://bakamuck0-sudo.github.io/sona/** · [репозиторий](https://github.com/bakamuck0-sudo/sona)

Сборка использует относительный `base: './'`, поэтому работает и в корне домена,
и по пути `/sona/`. Ветка `gh-pages` содержит только `dist/` (включая `.nojekyll`).

```bash
npm run build
cd dist && git add -A && git commit -m "Deploy" && git push origin gh-pages
```

## Источники и воспроизведение

### YouTube — живой режим

- Поиск: публичные Piped-инстансы (`src/lib/youtubeSearch.ts`), фильтр `music_songs`,
  дебаунс, кэш, перебор нескольких хостов и понятная ошибка с повтором.
- Воспроизведение: официальный YouTube IFrame API (`src/lib/youtubePlayer.ts`,
  `src/components/YouTubeStage.tsx`). Плеер видимый, с родными контролами и рекламой —
  так требуют правила YouTube. Прогресс/перемотка синхронизируются через API.
- Если автор запретил встраивание (коды 101/150), показывается оверлей
  «Открыть на YouTube» и «Пропустить».
- Ограничения: реклама, нет фонового воспроизведения, ~100 поисков/день при
  официальном API. Piped — неофициальный демо-путь: инстансы могут падать, а для
  продакшена нужен официальный YouTube Data API (ключ на сервере, не в бандле).

### SoundCloud — демо

Официальный API теперь требует Artist Pro и OAuth с `client_secret` (нужен бэкенд),
а `api-v2` не отдаёт CORS и стримы без авторизации. Поэтому источник работает на
встроенных демо-треках с симулированным прогрессом. Для реального SoundCloud нужен
бэкенд (Cloudflare Worker/Vercel) с OAuth и проксированием HLS. Учтите: ToS
SoundCloud запрещает объединять их контент с YouTube в одном плеере.

### Демо-треки

12 треков из `src/data/tracks.ts` с процедурными SVG-обложками; у них есть бейдж
«Демо», а прогресс симулируется таймером в `PlayerContext`.

Палитра фона считается из реальных пикселей обложки (`src/lib/palette.ts`), для
YouTube-миниатюр есть детерминированный fallback.

## Экраны

- **Поиск** — стеклянная строка, переключатель YouTube Music / SoundCloud, живые
  результаты YouTube, подсказки при пустом запросе, скелетоны, ошибки с retry.
- **Плеер** — видео или обложка со свечением, перемотка пальцем/мышью и с клавиатуры,
  Play/Pause, Next/Prev, лайк, «Поделиться». Свайп обложки для демо-треков.
- **Медиатека** — лайкнутые треки из `localStorage` (`sona.library.v3`, миграция из v2),
  «Слушать всё», удаление сердечком, пустое состояние.
- **Mini-player** — над таб-баром на «Поиске» и в «Медиатеке».

## Структура

```
src/
  App.tsx                    каркас, вкладки, dock
  screens/                   SearchScreen, PlayerScreen, LibraryScreen
  components/                AmbientBackground, TabBar, TrackRow, YouTubeStage, …
  state/                     PlayerContext (очередь, прогресс, IFrame-синхронизация),
                             LibraryContext (localStorage)
  hooks/                     useTrackSearch (демо), useYouTubeSearch (живой поиск)
  lib/                       YouTube search/player, Telegram, палитра, форматирование
  data/tracks.ts             демо-треки + генератор SVG-обложек
  types/youtube.d.ts         типы IFrame API
  index.css                  Tailwind 4, glass, анимации, safe-area
```

## Проверено

- `npm run build` — без ошибок TypeScript; `oxlint` — только информационные warning'и.
- GitHub Pages (HTTPS): живой поиск (20 результатов), IFrame-плеер, play/pause,
  перемотка, лайк, сохранение в медиатеке после перезагрузки.
- Ошибка встраивания (код 150) — оверлей с «Пропустить» и ссылкой на YouTube.
- 390×844, 430×932, 320×568: нет горизонтального скролла, контролы не уезжают под док.
- SoundCloud-демо и переключение источников.
