# Sona — Telegram Mini App

Минималистичный музыкальный плеер в стиле Apple Music / Spotify: матовое стекло,
ambient-градиент под обложку текущего трека и три экрана в нижней навигации.
Два живых источника: **YouTube** (поиск + официальный IFrame-плеер) и **Audius**
(открытый каталог, полные треки через `<audio>`).

**Стек:** React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · framer-motion · lucide-react · [@twa-dev/sdk](https://github.com/twa-dev/SDK)

**Live:** https://bakamuck0-sudo.github.io/sona/

## Запуск

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc -b && vite build → dist/
npm run preview    # локальный предпросмотр production-сборки
```

> YouTube блокирует встраивание с `http://localhost` (ошибка 150). Поиск и Audius
> работают локально, но YouTube-видео запускается только на HTTPS-домене.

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

## Источники

### YouTube — живой режим

- Поиск: публичные Piped-инстансы (`src/lib/youtubeSearch.ts`), фильтр `music_songs`,
  дебаунс, кэш, перебор хостов, понятная ошибка с повтором.
- Воспроизведение: официальный YouTube IFrame API (`src/lib/youtubePlayer.ts`,
  `src/components/YouTubeStage.tsx`). Плеер видимый, с родными контролами и рекламой.
  Прогресс/перемотка синхронизируются через API.
- Коды 101/150 → оверлей «Открыть на YouTube» и «Пропустить».
- Ограничения: реклама, нет фонового воспроизведения. Piped — неофициальный
  демо-путь; для продакшена нужен официальный YouTube Data API (ключ на сервере).

### Audius — живой режим

- Поиск и тренды: официальный открытый API `https://api.audius.co/v1`
  (`src/lib/audius.ts`), CORS `*`, без ключей.
- Воспроизведение: `<audio>` со стримом `/v1/tracks/{id}/stream` — полные треки,
  без рекламы и встраивания. Позиция/длительность берутся из событий элемента.
- Обложки отдаются с CORS, поэтому ambient-палитра считается из реальных пикселей.
- Gated/удалённые треки отфильтровываются. Стрим-URL подписанный и со временем истекает.

### SoundCloud — не подключён

Официальный API требует Artist Pro и OAuth с `client_secret` (нужен бэкенд),
`api-v2` не отдаёт CORS и HLS-стримы без `track_authorization`, а ToS запрещает
объединять SoundCloud с YouTube в одном плеере. Встроенные демо-треки остались
только для старых записей в медиатеке; в переключателе источников их нет.

## Локальный режим без рекламы (yt-dlp)

Для **личного** запуска можно играть YouTube-аудио через локальный мост
`server/sona_server.py`: yt-dlp резолвит поток, сервер проксирует его с поддержкой
HTTP Range (перемотка), реклама и видео не участвуют. Это не часть публичного
деплоя: GitHub Pages собирается без переменных ниже и остаётся на официальном плеере.

```bash
# 1. Мост (нужен Python 3 и yt-dlp: pip install yt-dlp)
SONA_TOKEN=my-secret python3 server/sona_server.py
# если YouTube просит войти — используй cookies браузера:
SONA_TOKEN=my-secret SONA_COOKIES_FROM_BROWSER=firefox python3 server/sona_server.py
# или файл cookies.txt:
SONA_TOKEN=my-secret SONA_COOKIES=/path/to/cookies.txt python3 server/sona_server.py

# 2. Фронтенд с включённым мостом
VITE_YTDLP_API=http://127.0.0.1:8787 \
VITE_YTDLP_TOKEN=my-secret \
npm run dev
```

- Приложение покажет обложку вместо видео и будет играть аудио без рекламы.
- Для телефона/Telegram `127.0.0.1` — это сам телефон: мост должен быть доступен
  по HTTPS (VPS или туннель) и защищён токеном. Не выкладывай сборку с
  `VITE_YTDLP_*` на публичный URL.
- yt-dlp ломается при изменениях YouTube, часть видео требует cookies, а сама схема
  нарушает ToS YouTube. Это режим для себя, не для публичного сервиса.
- Публичная сборка (`npm run build` без переменных) использует официальный IFrame
  с рекламой — так и задумано.

### Same-origin на своём сервере (телефон/VPS)

Если приложение и мост живут на одном хосте (например, телефон + Cloudflare Tunnel),
собери фронт с `origin` и отдай `dist` тем же сервером:

```bash
VITE_YTDLP_API=origin VITE_YTDLP_TOKEN=my-secret npm run build
SONA_STATIC_DIR=/path/to/dist SONA_TOKEN=my-secret python3 server/sona_server.py
```

Тогда `/stream` берётся с текущего origin, CORS не нужен, а приложение и аудио
открываются по одному HTTPS-адресу. Такой билд не деплоить на GitHub Pages:
там остаётся официальная версия.

## Скорость загрузки

Узкое место — не канал, а резолв yt-dlp перед первым байтом:

| Сценарий | Время до старта |
|---|---|
| холодный резолв (yt-dlp) | ~3.5 с |
| тёплый кэш моста | ~0.4 с |
| первый тап после прогрева поиска | ~0.9 с |
| следующий трек после прогрева | ~1.3 с |

Что сделано: эндпоинт `/warm/{videoId}`, прогрев первого результата поиска,
прогрев следующего трека во время playback, per-video lock от параллельных
резолвов, дисковый кэш `resolve-cache.json` на час (переживает рестарт моста)
и индикатор буферизации в плеере. Дальше по желанию: кэш самих аудиофайлов
на диске (мгновенные повторы) или перенос моста на VPS/десктоп.

## Доступ по Telegram ID

PWA и мост закрыты сессией. Вход:

1. Приложение показывает 6-значный код и кнопку **Открыть @SonaaMusicBot**.
2. Отправь боту `/start login_КОД` (кнопка подставляет код сама).
3. Бот проверяет Telegram ID по `allowed_ids.json`; если ID разрешён — подтверждает код.
4. Приложение получает подписанную сессию на 30 дней.

Управление доступом (только владелец, `SONA_OWNER_ID`):

```
/allow 123456789
/deny 123456789
```

Секреты (`SONA_BOT_TOKEN`, `SONA_SESSION_SECRET`) и `allowed_ids.json` лежат
только на телефоне в `~/sona` и не коммитятся. Публичный GitHub Pages остаётся
официальной версией без auth; домен `sona.hadgefrog.zip` — личная.

## iPhone и фоновое прослушивание

Приложение можно поставить как PWA с домашнего экрана:

1. Открой `https://sona.hadgefrog.zip` в **Safari** на iPhone.
2. «Поделиться» → **На экран «Домой»**.
3. Запусти Sona с иконки, включи трек и заблокируй экран.

Что для этого сделано: `manifest.json` + PNG-иконки, `display: standalone`,
Media Session (title/artist, prev/next, seek, обложка), стрим в **m4a/AAC**
(а не WebM/Opus), `audioSession.type = 'playback'` и loop-обход бага WebKit,
из-за которого в фоне не запускался следующий трек после естественного конца.

Ограничения: фоновое аудио в iOS PWA не гарантировано и зависит от версии iOS
(в iOS 26 были регрессии, часть исправлена в 26.2). Если звук останавливается
на заблокированном экране, нужен нативный плеер: Capacitor + нативный
audio-plugin или SwiftUI + AVPlayer. Для сборки нужен macOS/Xcode и подпись;
App Store такое приложение, скорее всего, отклонит, поэтому реалистичны
TestFlight/сайдлоад (AltStore/SideStore) или платный dev-аккаунт.

Сервер (Android-телефон) должен оставаться онлайн — iPhone стримит с него.

## Экраны

- **Поиск** — стеклянная строка, переключатель YouTube Music / Audius, живые
  результаты, тренды Audius при пустом запросе, подсказки YouTube, скелетоны,
  ошибки с retry.
- **Плеер** — видео (YouTube) или обложка (Audius/демо) со свечением, перемотка
  пальцем/мышью и с клавиатуры, Play/Pause, Next/Prev, лайк, «Поделиться».
  Свайп обложки для Audius и демо-треков.
- **Медиатека** — лайкнутые треки из `localStorage` (`sona.library.v3`, миграция из v2),
  «Слушать всё», удаление сердечком, пустое состояние.
- **Mini-player** — над таб-баром на «Поиске» и в «Медиатеке».

## Структура

```
src/
  App.tsx                    каркас, вкладки, dock
  screens/                   SearchScreen, PlayerScreen, LibraryScreen
  components/                AmbientBackground, TabBar, TrackRow, YouTubeStage, …
  state/                     PlayerContext (YouTube IFrame + Audius audio + демо),
                             LibraryContext (localStorage)
  hooks/                     useYouTubeSearch, useAudiusSearch
  lib/                       youtubeSearch/youtubePlayer, audius, Telegram, палитра
  data/tracks.ts             демо-треки + генератор SVG-обложек
  types/youtube.d.ts         типы IFrame API
  index.css                  Tailwind 4, glass, анимации, safe-area
```

## Проверено

- `npm run build` — без ошибок TypeScript.
- GitHub Pages (HTTPS): YouTube-поиск (20 результатов), IFrame-плеер, play/pause,
  перемотка; Audius-тренды/поиск, стрим, перемотка, лайк.
- Медиатека переживает перезагрузку для обоих источников.
- Ошибка встраивания YouTube (код 150) — оверлей с «Пропустить».
- 390×844, 430×932, 320×568: нет горизонтального скролла, контролы не уезжают под док.
