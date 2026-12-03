#!/usr/bin/env python3
"""Sona local yt-dlp audio bridge.

Runs on your machine, resolves YouTube audio with yt-dlp and proxies the
stream (with HTTP Range support) so the browser can seek. Intended for
personal/local use only: it is not deployed with the static Mini App and
should never be exposed as a public service.

Usage:
    SONA_TOKEN=my-secret python3 server/sona_server.py

Then run the frontend with:
    VITE_YTDLP_API=http://127.0.0.1:8787 \
    VITE_YTDLP_TOKEN=my-secret \
    npm run dev
"""

import hmac
import json
import mimetypes
import os
import re
import re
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

TOKEN = os.environ.get("SONA_TOKEN", "sona-local")
COOKIES = os.environ.get("SONA_COOKIES", "").strip()
COOKIES_FROM_BROWSER = os.environ.get("SONA_COOKIES_FROM_BROWSER", "").strip()
STATIC_DIR = os.environ.get("SONA_STATIC_DIR", "").strip()
HOST = os.environ.get("SONA_HOST", "127.0.0.1")
PORT = int(os.environ.get("SONA_PORT", "8787"))
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        "SONA_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
CACHE_TTL = 60 * 60
CACHE_FILE = os.environ.get(
    "SONA_CACHE_FILE",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "resolve-cache.json"),
)
CACHE = {}
CACHE_LOCK = threading.Lock()
RESOLVE_LOCKS = {}
RESOLVE_LOCKS_GUARD = threading.Lock()
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
CHUNK = 64 * 1024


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


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # keep the console readable
        message = re.sub(r"token=[^&\s]+", "token=***", fmt % args)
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
        self.send_header("Access-Control-Allow-Headers", "Range, Content-Type, Authorization")
        self.send_header(
            "Access-Control-Expose-Headers",
            "Content-Length, Content-Range, Accept-Ranges, Content-Type",
        )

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

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)

        if parsed.path == "/health":
            body = b'{"ok":true}'
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path.startswith("/warm/"):
            video_id = parsed.path.split("/", 2)[2]
            token = (urllib.parse.parse_qs(parsed.query).get("token") or [""])[0]
            if not hmac.compare_digest(token, TOKEN):
                self.send_error(403, "bad token")
                return
            if not VIDEO_ID_RE.match(video_id):
                self.send_error(400, "bad video id")
                return
            try:
                resolve(video_id)
            except Exception as exc:  # noqa: BLE001
                self.send_error(502, f"yt-dlp failed: {exc}")
                return
            body = b'{"ok":true}'
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if not parsed.path.startswith("/stream/"):
            if STATIC_DIR:
                self._serve_static(parsed.path)
            else:
                self.send_error(404)
            return

        video_id = parsed.path.split("/", 2)[2]
        token = (urllib.parse.parse_qs(parsed.query).get("token") or [""])[0]
        if not hmac.compare_digest(token, TOKEN):
            self.send_error(403, "bad token")
            return
        if not VIDEO_ID_RE.match(video_id):
            self.send_error(400, "bad video id")
            return

        try:
            upstream_url = resolve(video_id)
        except Exception as exc:  # noqa: BLE001 - surface yt-dlp failures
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
            # The signed URL may have expired — resolve once more.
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
    if TOKEN == "sona-local":
        print("WARNING: using the default token 'sona-local'. Set SONA_TOKEN.")
    print(f"Sona yt-dlp bridge: http://{HOST}:{PORT}")
    if STATIC_DIR:
        print(f"Static app: {STATIC_DIR}")
    if COOKIES or COOKIES_FROM_BROWSER:
        print("Cookies: configured (helps with YouTube sign-in checks)")
    else:
        print("Cookies: not set. If YouTube asks to sign in, set SONA_COOKIES_FROM_BROWSER or SONA_COOKIES.")
    print("Personal/local use only. YouTube ToS and copyright apply.")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
