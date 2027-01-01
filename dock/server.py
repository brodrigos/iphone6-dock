"""HTTP + WebSocket server for the dock page, config page and API."""

from __future__ import annotations

import asyncio
import json
import socket
import time

from aiohttp import ClientSession, WSMsgType, web

from . import APP_DIR, read_version
from . import news as news_mod
from . import updater
from . import weather as weather_mod
from .collectors import Collector
from .config import THEMES, ConfigStore

WEB_DIR = APP_DIR / "web"
METRICS_INTERVAL = 1.0


def lan_addresses() -> list[str]:
    addrs = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("8.8.8.8", 80))
            addrs.add(s.getsockname()[0])
        finally:
            s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127."):
                addrs.add(ip)
    except OSError:
        pass
    return sorted(addrs)


class DockServer:
    def __init__(self, store: ConfigStore):
        self.store = store
        self.collector = Collector()
        self.clients: set[web.WebSocketResponse] = set()
        self.weather: dict | None = None
        self.weather_error: str | None = None
        self.news: dict | None = None
        self.news_error: str | None = None
        self.metrics: dict | None = None
        self._refresh_weather = asyncio.Event()
        self._refresh_news = asyncio.Event()
        self._session: ClientSession | None = None

    async def start(self, app: web.Application):
        self._session = ClientSession()
        app["dock"] = self
        self._tasks = [
            asyncio.create_task(self._metrics_loop()),
            asyncio.create_task(self._weather_loop()),
            asyncio.create_task(self._news_loop()),
        ]

    async def cleanup(self, app: web.Application):
        for task in self._tasks:
            task.cancel()
        await asyncio.gather(*self._tasks, return_exceptions=True)
        for ws in list(self.clients):
            await ws.close()
        if self._session:
            await self._session.close()

    # ---------------------------------------------------------------- loops
    async def _metrics_loop(self):
        while True:
            start = time.monotonic()
            try:
                self.metrics = await asyncio.to_thread(self.collector.sample)
                await self.broadcast(self._payload())
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # keep the dock alive
                print(f"[metrics] erro: {exc}", flush=True)
            elapsed = time.monotonic() - start
            await asyncio.sleep(max(0.05, METRICS_INTERVAL - elapsed))

    async def _weather_loop(self):
        while True:
            try:
                await self.refresh_weather()
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                self.weather_error = str(exc)
                print(f"[weather] erro: {exc}", flush=True)
            self._refresh_weather.clear()
            minutes = self.store.value["refresh_weather_minutes"]
            try:
                await asyncio.wait_for(self._refresh_weather.wait(), timeout=minutes * 60)
            except asyncio.TimeoutError:
                pass

    async def _news_loop(self):
        while True:
            try:
                await self.refresh_news()
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                self.news_error = str(exc)
                print(f"[news] erro: {exc}", flush=True)
            self._refresh_news.clear()
            minutes = self.store.value["refresh_news_minutes"]
            try:
                await asyncio.wait_for(self._refresh_news.wait(), timeout=minutes * 60)
            except asyncio.TimeoutError:
                pass

    async def refresh_weather(self):
        cfg = self.store.value
        assert self._session is not None
        data = await weather_mod.fetch_weather(self._session, cfg["city"], cfg["weather_units"])
        self.weather = data
        self.weather_error = None
        await self.broadcast(self._payload())

    async def refresh_news(self):
        cfg = self.store.value
        assert self._session is not None
        n = cfg["news"]
        data = await news_mod.fetch_news(self._session, n["mode"], n["region"], n["query"])
        self.news = data
        self.news_error = None
        await self.broadcast(self._payload())

    # -------------------------------------------------------------- payload
    def _client_config(self) -> dict:
        cfg = self.store.value
        return {
            "theme": cfg["theme"],
            "custom_theme": cfg["custom_theme"],
            "ticker_speed": cfg["ticker_speed"],
            "news_font_size": cfg.get("news_font_size", 12),
            "card_font_scale": cfg.get("card_font_scale", 100),
            "language": cfg["language"],
        }

    def _payload(self) -> dict:
        return {
            "t": "state",
            "server_time": round(time.time(), 3),
            "version": read_version(),
            "metrics": self.metrics,
            "history": self.collector.history_snapshot(),
            "weather": self.weather,
            "weather_error": self.weather_error,
            "news": self.news,
            "news_error": self.news_error,
            "config": self._client_config(),
        }

    async def broadcast(self, payload: dict):
        if not self.clients:
            return
        text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        dead = []
        for ws in list(self.clients):
            if ws.closed:
                dead.append(ws)
                continue
            try:
                await ws.send_str(text)
            except (ConnectionError, RuntimeError):
                dead.append(ws)
        for ws in dead:
            self.clients.discard(ws)

    # ------------------------------------------------------------- handlers
    async def ws_handler(self, request: web.Request) -> web.WebSocketResponse:
        ws = web.WebSocketResponse(heartbeat=10.0, max_msg_size=4096)
        await ws.prepare(request)
        self.clients.add(ws)
        try:
            await ws.send_str(json.dumps(self._payload(), ensure_ascii=False, separators=(",", ":")))
            async for msg in ws:
                if msg.type == WSMsgType.TEXT and msg.data == "ping":
                    await ws.send_str("pong")
                elif msg.type in (WSMsgType.ERROR, WSMsgType.CLOSE):
                    break
        finally:
            self.clients.discard(ws)
        return ws


async def index(request: web.Request) -> web.FileResponse:
    return web.FileResponse(WEB_DIR / "index.html", headers={"Cache-Control": "no-cache"})


async def config_page(request: web.Request) -> web.FileResponse:
    return web.FileResponse(WEB_DIR / "config.html", headers={"Cache-Control": "no-cache"})


async def api_config_get(request: web.Request) -> web.Response:
    dock: DockServer = request.app["dock"]
    cfg = dock.store.value
    host = request.host.split(":")[0]
    ips = lan_addresses()
    port = request.app["port"]
    return web.json_response(
        {
            "config": cfg,
            "themes": list(THEMES),
            "regions": news_mod.REGION_OPTIONS,
            "version": read_version(),
            "update": {"installed": updater.installed_tag() or f"v{read_version()}"},
            "urls": {
                "dock": [f"http://{ip}:{port}/" for ip in ips] or [f"http://{host}:{port}/"],
                "config": f"http://127.0.0.1:{port}/config",
            },
            "status": {
                "clients": len(dock.clients),
                "weather_error": dock.weather_error,
                "news_error": dock.news_error,
                "weather_updated": (dock.weather or {}).get("updated_at"),
                "news_updated": (dock.news or {}).get("updated_at"),
            },
        },
        dumps=lambda obj: json.dumps(obj, ensure_ascii=False),
    )


async def api_config_post(request: web.Request) -> web.Response:
    dock: DockServer = request.app["dock"]
    try:
        patch = await request.json()
    except (ValueError, json.JSONDecodeError):
        return web.json_response({"ok": False, "error": "JSON invalido"}, status=400)
    if not isinstance(patch, dict):
        return web.json_response({"ok": False, "error": "Objeto esperado"}, status=400)
    old = dock.store.value
    new = dock.store.update(patch)
    if new["city"] != old["city"] or new["weather_units"] != old["weather_units"]:
        dock._refresh_weather.set()
    if new["news"] != old["news"]:
        dock._refresh_news.set()
    await dock.broadcast(dock._payload())
    return web.json_response(
        {"ok": True, "config": new},
        dumps=lambda obj: json.dumps(obj, ensure_ascii=False),
    )


async def api_geocode(request: web.Request) -> web.Response:
    dock: DockServer = request.app["dock"]
    query = request.query.get("q", "")
    try:
        results = await weather_mod.geocode(dock._session, query, "pt")
    except Exception as exc:
        return web.json_response({"ok": False, "error": str(exc)}, status=502)
    return web.json_response({"ok": True, "results": results}, dumps=lambda o: json.dumps(o, ensure_ascii=False))


async def api_health(request: web.Request) -> web.Response:
    dock: DockServer = request.app["dock"]
    return web.json_response(
        {
            "ok": True,
            "version": read_version(),
            "clients": len(dock.clients),
            "weather": dock.weather is not None,
            "news": dock.news is not None,
        }
    )


async def api_update_check(request: web.Request) -> web.Response:
    try:
        info = await asyncio.to_thread(updater.pending_update)
        return web.json_response(
            {"ok": True, "current": info["current"], "latest": info["latest"], "available": info["available"]}
        )
    except Exception as exc:
        return web.json_response({"ok": False, "error": str(exc)}, status=502)


async def _static(request: web.Request) -> web.FileResponse:
    rel = request.match_info.get("tail", "")
    target = (WEB_DIR / rel).resolve()
    if not str(target).startswith(str(WEB_DIR.resolve())) or not target.is_file():
        raise web.HTTPNotFound()
    headers = {"Cache-Control": "no-cache"}
    return web.FileResponse(target, headers=headers)


def create_app(store: ConfigStore | None = None) -> web.Application:
    store = store or ConfigStore()
    app = web.Application(client_max_size=64 * 1024)
    dock = DockServer(store)
    app["port"] = store.value.get("port", 8787)
    app.on_startup.append(dock.start)
    app.on_cleanup.append(dock.cleanup)
    app.add_routes(
        [
            web.get("/", index),
            web.get("/config", config_page),
            web.get("/ws", dock.ws_handler),
            web.get("/api/config", api_config_get),
            web.post("/api/config", api_config_post),
            web.get("/api/geocode", api_geocode),
            web.get("/api/health", api_health),
            web.get("/api/update-check", api_update_check),
            web.static("/css", WEB_DIR / "css"),
            web.static("/js", WEB_DIR / "js"),
            web.get("/{tail:.*}", _static),
        ]
    )
    return app


def run(host: str | None = None, port: int | None = None) -> None:
    store = ConfigStore()
    if host is None:
        host = "0.0.0.0"  # LAN access for the iPhone
    if port is None:
        port = int(store.value.get("port", 8787))
    app = create_app(store)
    app["port"] = port
    print(f"iPhone6 Dock {read_version()} em http://{host}:{port}", flush=True)
    for ip in lan_addresses():
        print(f"  iPhone:  http://{ip}:{port}/", flush=True)
    print(f"  Config:  http://127.0.0.1:{port}/config", flush=True)
    web.run_app(app, host=host, port=port, print=None, access_log=None)
