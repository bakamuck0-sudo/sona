#!/usr/bin/env python3
"""Sona local yt-dlp audio bridge + Telegram access gate.

Runs on the phone: resolves YouTube audio with yt-dlp, proxies the stream
(HTTP Range), serves the built PWA, and lets only allowlisted Telegram IDs
through. Personal use only.

Env:
    SONA_TOKEN             static admin fallback token (optional)
    SONA_BOT_TOKEN         Telegram bot token (access bot)
    SONA_BOT_USERNAME      bot username without @
    SONA_SESSION_SECRET    HMAC secret for session tokens
    SONA_OWNER_ID          owner Telegram ID (can /allow, /deny)
    SONA_ALLOWED_FILE      JSON list of allowed Telegram IDs
    SONA_STATIC_DIR        directory with the built PWA
    SONA_COOKIES           optional cookies.txt for yt-dlp
    SONA_COOKIES_FROM_BROWSER  firefox/chrome for yt-dlp
"""

import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    import yt_dlp
except ImportError:
    sys.exit("yt-dlp is required: pip install yt-dlp")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

TOKEN = os.environ.get("SONA_TOKEN", "sona-local")
BOT_TOKEN = os.environ.get("SONA_BOT_TOKEN", "").strip()
BOT_USERNAME = os.environ.get("SONA_BOT_USERNAME", "").strip().lstrip("@")
SESSION_SECRET = os.environ.get("SONA_SESSION_SECRET", "").strip()
COOKIES = os.environ.get("SONA_COOKIES", "").strip()
COOKIES_FROM_BROWSER = os.environ.get("SONA_COOKIES_FROM_BROWSER", "").strip()
STATIC_DIR = os.environ.get("SONA_STATIC_DIR", "").strip()
HOST = os.environ.get("SONA_HOST", "127.0.0.1")
PORT = int(os.environ.get("SONA_PORT", "8787"))
ALLOWED_FILE = os.environ.get(
    "SONA_ALLOWED_FILE", os.path.join(BASE_DIR, "allowed_ids.json")
)
try:
    OWNER_ID = int(os.environ.get("SONA_OWNER_ID", "0") or 0)
except ValueError:
    OWNER_ID = 0

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        "SONA_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

CACHE_TTL = 60 * 60
CACHE_FILE = os.environ.get(
    "SONA_CACHE_FILE", os.path.join(BASE_DIR, "resolve-cache.json")
)
CACHE = {}
CACHE_LOCK = threading.Lock()
RESOLVE_LOCKS = {}
RESOLVE_LOCKS_GUARD = threading.Lock()

SESSION_TTL = 30 * 24 * 60 * 60
AUTH_CODE_TTL = 5 * 60
AUTH_CODES = {}
AUTH_LOCK = threading.Lock()
ALLOWED_LOCK = threading.Lock()

VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
CHUNK = 64 * 1024


# ---------------------------------------------------------------------------
# resolve cache
# ---------------------------------------------------------------------------


def load_cache() -> None:
    try:
        with open(CACHE_FILE, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except (FileNotFoundError, ValueError, OSError):
        return
    if not isinstance(data, dict):
        return
    now = time.time()
    with CACHE_LOCK:
        for video_id, entry in data.items():
            if (
                isinstance(entry, list)
                and len(entry) == 2
                and isinstance(entry[0], str)
                and isinstance(entry[1], (int, float))
                and entry[1] > now
            ):
                CACHE[video_id] = (entry[0], float(entry[1]))


def save_cache() -> None:
    try:
        with CACHE_LOCK:
            data = {key: value for key, value in CACHE.items() if value[1] > time.time()}
        tmp = f"{CACHE_FILE}.tmp"
        with open(tmp, "w", encoding="utf-8") as handle:
            json.dump(data, handle)
        os.replace(tmp, CACHE_FILE)
        os.chmod(CACHE_FILE, 0o600)
    except OSError:
        pass


def resolve(video_id: str) -> str:
    with RESOLVE_LOCKS_GUARD:
        lock = RESOLVE_LOCKS.setdefault(video_id, threading.Lock())

    with lock:
        now = time.time()
        with CACHE_LOCK:
            cached = CACHE.get(video_id)
            if cached and cached[1] > now:
                return cached[0]

        options = {
            "format": "bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio/best",
            "quiet": True,
            "no_warnings": True,
            "noplaylist": True,
            "socket_timeout": 20,
        }
        if COOKIES:
            options["cookiefile"] = COOKIES
        if COOKIES_FROM_BROWSER:
            options["cookiesfrombrowser"] = (COOKIES_FROM_BROWSER, None, None, None)

        with yt_dlp.YoutubeDL(options) as ydl:
            info = ydl.extract_info(
                f"https://www.youtube.com/watch?v={video_id}", download=False
            )

        url = info.get("url")
        if not url:
            formats = info.get("formats") or []
            audio = [
                fmt
                for fmt in formats
                if fmt.get("acodec") != "none"
                and fmt.get("vcodec") == "none"
                and fmt.get("url")
            ]
            audio.sort(key=lambda fmt: fmt.get("abr") or 0, reverse=True)
            url = audio[0]["url"] if audio else None
        if not url:
            raise RuntimeError("no audio stream found")

        with CACHE_LOCK:
            CACHE[video_id] = (url, now + CACHE_TTL)
        save_cache()
        return url


# ---------------------------------------------------------------------------
# allowlist / sessions
# ---------------------------------------------------------------------------


def load_allowed() -> set[int]:
    ids: set[int] = set()
    if OWNER_ID:
        ids.add(OWNER_ID)
    try:
        with open(ALLOWED_FILE, "r", encoding="utf-8") as handle:
            data = json.load(handle)
        if isinstance(data, list):
            for item in data:
                try:
                    ids.add(int(item))
                except (TypeError, ValueError):
                    pass
    except (FileNotFoundError, ValueError, OSError):
        pass
    return ids


def save_allowed(ids: set[int]) -> None:
    try:
        with ALLOWED_LOCK:
            tmp = f"{ALLOWED_FILE}.tmp"
            with open(tmp, "w", encoding="utf-8") as handle:
                json.dump(sorted(ids), handle)
            os.replace(tmp, ALLOWED_FILE)
            os.chmod(ALLOWED_FILE, 0o600)
    except OSError:
        pass


def is_allowed(uid: int) -> bool:
    return int(uid) in load_allowed()


def _b64e(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _b64d(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def issue_session(uid: int) -> str:
    if not SESSION_SECRET:
        raise RuntimeError("SONA_SESSION_SECRET is not set")
    payload = json.dumps(
        {"uid": int(uid), "exp": int(time.time()) + SESSION_TTL},
        separators=(",", ":"),
    ).encode()
    body = _b64e(payload)
    signature = hmac.new(SESSION_SECRET.encode(), body.encode(), hashlib.sha256).digest()
    return f"{body}.{_b64e(signature)}"


def verify_session(token: str):
    if not SESSION_SECRET or not token or "." not in token:
        return None
    body, signature = token.rsplit(".", 1)
    expected = hmac.new(SESSION_SECRET.encode(), body.encode(), hashlib.sha256).digest()
    try:
        given = _b64d(signature)
    except (ValueError, TypeError):
        return None
    if not hmac.compare_digest(given, expected):
        return None
    try:
        payload = json.loads(_b64d(body))
        uid = int(payload["uid"])
        expires = int(payload["exp"])
    except (ValueError, TypeError, KeyError, json.JSONDecodeError):
        return None
    if expires < time.time():
        return None
    return uid


def check_access(query: dict) -> int | None:
    session = (query.get("session") or [""])[0]
    uid = verify_session(session)
    if uid is not None and is_allowed(uid):
        return uid
    token = (query.get("token") or [""])[0]
    if TOKEN and hmac.compare_digest(token, TOKEN):
        return -1  # admin fallback
    return None


# ---------------------------------------------------------------------------
# Telegram bot (long polling, no extra dependency)
# ---------------------------------------------------------------------------


def bot_call(method: str, payload: dict | None = None, timeout: int = 40) -> dict:
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/{method}"
    data = json.dumps(payload or {}).encode()
    request = urllib.request.Request(
        url, data=data, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def bot_send(chat_id: int, text: str) -> None:
    try:
        bot_call("sendMessage", {"chat_id": chat_id, "text": text}, timeout=15)
    except Exception as exc:  # noqa: BLE001
        print(f"bot send failed: {exc}", flush=True)


def bot_loop() -> None:
    global BOT_USERNAME
    print("Telegram access bot started", flush=True)
    offset = 0
    while True:
        try:
            data = bot_call(
                "getUpdates",
                {"offset": offset, "timeout": 30, "allowed_updates": ["message"]},
                timeout=45,
            )
            if not data.get("ok"):
                time.sleep(3)
                continue
            for update in data.get("result", []):
                offset = max(offset, int(update.get("update_id", 0)) + 1)
                message = update.get("message") or {}
                text = (message.get("text") or "").strip()
                chat_id = (message.get("chat") or {}).get("id")
                user = message.get("from") or {}
                uid = int(user.get("id") or 0)
                if not chat_id or not uid or not text:
                    continue

                parts = text.split()
                command = parts[0].split("@")[0]

                if command in ("/start", "/login"):
                    code = ""
                    if command == "/login" and len(parts) > 1 and parts[1].isdigit():
                        code = parts[1]
                    elif (
                        command == "/start"
                        and len(parts) > 1
                        and parts[1].startswith("login_")
                    ):
                        code = parts[1][6:]

                    if code:
                        reply = "Код не найден или истёк. Получи новый в приложении."
                        with AUTH_LOCK:
                            entry = AUTH_CODES.get(code)
                            if entry and entry["exp"] >= time.time():
                                if is_allowed(uid):
                                    entry["status"] = "approved"
                                    entry["uid"] = uid
                                    reply = "✅ Готово. Вернись в Sona — доступ откроется сам."
                                else:
                                    entry["status"] = "denied"
                                    reply = (
                                        f"⛔ Нет доступа. Твой Telegram ID: {uid}. "
                                        "Передай его владельцу."
                                    )
                        bot_send(chat_id, reply)
                        continue

                    allowed = is_allowed(uid)
                    print(
                        f"START uid={uid} username={user.get('username') or ''} "
                        f"allowed={allowed}",
                        flush=True,
                    )
                    bot_send(
                        chat_id,
                        f"Твой Telegram ID: {uid}\n"
                        f"Доступ: {'есть' if allowed else 'нет'}.\n\n"
                        "Открой Sona и войди по коду из приложения.",
                    )
                    continue

                if command in ("/allow", "/deny"):
                    if not OWNER_ID or uid != OWNER_ID:
                        bot_send(chat_id, "Команда только для владельца.")
                        continue
                    if len(parts) < 2:
                        bot_send(chat_id, "Использование: /allow 123456789")
                        continue
                    try:
                        target = int(parts[1])
                    except ValueError:
                        bot_send(chat_id, "ID должен быть числом.")
                        continue
                    ids = load_allowed()
                    if command == "/allow":
                        ids.add(target)
                        save_allowed(ids)
                        bot_send(chat_id, f"✅ ID {target} добавлен.")
                    else:
                        ids.discard(target)
                        save_allowed(ids)
                        bot_send(chat_id, f"❌ ID {target} удалён.")
                    continue

                if command == "/whoami":
                    bot_send(chat_id, f"Твой Telegram ID: {uid}")

        except Exception as exc:  # noqa: BLE001
            print(f"bot loop error: {exc}", flush=True)
            time.sleep(3)


# ---------------------------------------------------------------------------
# HTTP server
# ---------------------------------------------------------------------------


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        message = re.sub(r"(token|session)=[^&\s]+", r"\1=***", fmt % args)
        sys.stderr.write("%s - %s\n" % (self.address_string(), message))

    def _cors(self):
        origin = self.headers.get("Origin")
        allowed = (
            origin
            and (
                origin in ALLOWED_ORIGINS
                or "*" in ALLOWED_ORIGINS
                or origin.startswith("http://localhost:")
                or origin.startswith("http://127.0.0.1:")
            )
        )
        if allowed:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
        self.send_header(
            "Access-Control-Allow-Headers", "Range, Content-Type, Authorization"
        )
        self.send_header(
            "Access-Control-Expose-Headers",
            "Content-Length, Content-Range, Accept-Ranges, Content-Type",
        )

    def send_json(self, status: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _serve_static(self, path: str):
        root = os.path.realpath(STATIC_DIR)
        rel = urllib.parse.unquote(path).lstrip("/") or "index.html"
        full = os.path.realpath(os.path.join(root, rel))
        if full != root and not full.startswith(root + os.sep):
            self.send_error(403)
            return
        if not os.path.isfile(full):
            full = os.path.join(root, "index.html")
            if not os.path.isfile(full):
                self.send_error(404)
                return

        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        with open(full, "rb") as handle:
            body = handle.read()

        self.send_response(200)
        self._cors()
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        if "/assets/" in path:
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

    # -- auth endpoints -----------------------------------------------------

    def _auth_request(self):
        if not (BOT_TOKEN and BOT_USERNAME and SESSION_SECRET):
            self.send_json(503, {"error": "auth is not configured"})
            return

        now = time.time()
        with AUTH_LOCK:
            for key, value in list(AUTH_CODES.items()):
                if value["exp"] < now:
                    AUTH_CODES.pop(key, None)
            code = None
            for _ in range(12):
                candidate = f"{secrets.randbelow(1_000_000):06d}"
                if candidate not in AUTH_CODES:
                    code = candidate
                    break
            if code is None:
                self.send_json(503, {"error": "try again"})
                return
            AUTH_CODES[code] = {
                "status": "pending",
                "uid": 0,
                "exp": now + AUTH_CODE_TTL,
            }

        self.send_json(
            200,
            {
                "code": code,
                "bot": BOT_USERNAME,
                "url": f"https://t.me/{BOT_USERNAME}?start=login_{code}",
            },
        )

    def _auth_status(self, code: str):
        if not SESSION_SECRET:
            self.send_json(503, {"error": "auth is not configured"})
            return
        with AUTH_LOCK:
            entry = AUTH_CODES.get(code)
            if not entry or entry["exp"] < time.time():
                AUTH_CODES.pop(code, None)
                self.send_json(200, {"status": "expired"})
                return
            if entry["status"] == "approved":
                uid = int(entry["uid"])
                AUTH_CODES.pop(code, None)
                try:
                    session = issue_session(uid)
                except RuntimeError:
                    self.send_json(503, {"error": "session secret is not set"})
                    return
                self.send_json(
                    200,
                    {"status": "approved", "session": session, "user": {"id": uid}},
                )
            elif entry["status"] == "denied":
                self.send_json(200, {"status": "denied"})
            else:
                self.send_json(200, {"status": "pending"})

    def _auth_me(self, query: dict):
        session = (query.get("session") or [""])[0]
        uid = verify_session(session)
        if uid is None or not is_allowed(uid):
            self.send_json(401, {"error": "unauthorized"})
            return
        self.send_json(200, {"user": {"id": uid}})

    # -- GET ----------------------------------------------------------------

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        query = urllib.parse.parse_qs(parsed.query)

        if parsed.path == "/health":
            self.send_json(200, {"ok": True})
            return

        if parsed.path == "/auth/request":
            self._auth_request()
            return

        if parsed.path == "/auth/status":
            self._auth_status((query.get("code") or [""])[0])
            return

        if parsed.path == "/auth/me":
            self._auth_me(query)
            return

        if parsed.path.startswith("/warm/"):
            video_id = parsed.path.split("/", 2)[2]
            if check_access(query) is None:
                self.send_json(403, {"error": "unauthorized"})
                return
            if not VIDEO_ID_RE.match(video_id):
                self.send_error(400, "bad video id")
                return
            try:
                resolve(video_id)
            except Exception as exc:  # noqa: BLE001
                self.send_error(502, f"yt-dlp failed: {exc}")
                return
            self.send_json(200, {"ok": True})
            return

        if not parsed.path.startswith("/stream/"):
            if STATIC_DIR:
                self._serve_static(parsed.path)
            else:
                self.send_error(404)
            return

        video_id = parsed.path.split("/", 2)[2]
        if check_access(query) is None:
            self.send_json(403, {"error": "unauthorized"})
            return
        if not VIDEO_ID_RE.match(video_id):
            self.send_error(400, "bad video id")
            return

        try:
            upstream_url = resolve(video_id)
        except Exception as exc:  # noqa: BLE001
            self.send_error(502, f"yt-dlp failed: {exc}")
            return

        range_header = self.headers.get("Range")
        headers = {"User-Agent": "Mozilla/5.0", "Accept": "*/*"}
        if range_header:
            headers["Range"] = range_header

        try:
            upstream = urllib.request.urlopen(
                urllib.request.Request(upstream_url, headers=headers), timeout=30
            )
        except urllib.error.HTTPError:
            with CACHE_LOCK:
                CACHE.pop(video_id, None)
            try:
                upstream_url = resolve(video_id)
                upstream = urllib.request.urlopen(
                    urllib.request.Request(upstream_url, headers=headers), timeout=30
                )
            except Exception as exc:  # noqa: BLE001
                self.send_error(502, f"upstream failed: {exc}")
                return

        self.send_response(upstream.status)
        self._cors()
        for name in ("Content-Type", "Content-Length", "Content-Range", "Accept-Ranges"):
            value = upstream.headers.get(name)
            if value:
                self.send_header(name, value)
        if not upstream.headers.get("Accept-Ranges"):
            self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

        try:
            while True:
                chunk = upstream.read(CHUNK)
                if not chunk:
                    break
                self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            upstream.close()


if __name__ == "__main__":
    load_cache()

    if BOT_TOKEN and not BOT_USERNAME:
        try:
            me = bot_call("getMe", timeout=10)
            BOT_USERNAME = me["result"]["username"]
        except Exception as exc:  # noqa: BLE001
            print(f"bot getMe failed: {exc}", flush=True)

    if TOKEN == "sona-local":
        print("WARNING: using the default admin token 'sona-local'.")
    print(f"Sona bridge: http://{HOST}:{PORT}")
    if STATIC_DIR:
        print(f"Static app: {STATIC_DIR}")
    if BOT_TOKEN and BOT_USERNAME and SESSION_SECRET:
        print(f"Auth: bot @{BOT_USERNAME}, owner={OWNER_ID or 'not set'}")
        threading.Thread(target=bot_loop, daemon=True).start()
    else:
        print("Auth: disabled (set SONA_BOT_TOKEN, SONA_BOT_USERNAME, SONA_SESSION_SECRET)")
    if COOKIES or COOKIES_FROM_BROWSER:
        print("Cookies: configured")
    else:
        print("Cookies: not set (YouTube may ask to sign in)")
    print("Personal use only. YouTube ToS and copyright apply.")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
