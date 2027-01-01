"""Load, normalize and save the user configuration."""

from __future__ import annotations

import copy
import json
import os
import tempfile
import threading
from pathlib import Path

from . import APP_DIR

DATA_DIR = Path(os.environ.get("DOCK_CONFIG_DIR", str(Path.home() / ".config" / "iphone6-dock")))

THEMES = ("neon", "minimal", "amber", "ocean", "matrix", "sunset", "nord", "sakura", "crimson", "custom")

DEFAULT_CONFIG = {
    "city": {
        "name": "Brookfield",
        "admin1": "Connecticut",
        "country": "United States",
        "country_code": "US",
        "latitude": 41.4826,
        "longitude": -73.412,
    },
    "language": "pt",  # pt | en | it
    "weather_units": "metric",
    "news": {
        "mode": "local",  # local | international
        "region": "US",
        "query": "",
    },
    "theme": "neon",
    "custom_theme": {
        "bg": "#05060d",
        "panel": "#0d1222",
        "accent": "#38f2ff",
        "accent2": "#ff3ec8",
        "text": "#eaf4ff",
        "muted": "#7f8fb0",
    },
    "ticker_speed": 55,  # pixels per second
    "news_font_size": 12,  # news ticker font size in px
    "card_font_scale": 100,  # card font size in percent (100 = normal)
    "refresh_weather_minutes": 20,
    "refresh_news_minutes": 20,
}

_HEX_RE = "0123456789abcdefABCDEF"


def _is_hex(value) -> bool:
    return isinstance(value, str) and len(value) == 7 and value[0] == "#" and all(c in _HEX_RE for c in value[1:])


def _clamp_int(value, low, high, fallback):
    try:
        num = int(round(float(value)))
    except (TypeError, ValueError):
        return fallback
    return max(low, min(high, num))


def _clean_city(value, base):
    if not isinstance(value, dict):
        return base
    city = dict(base)
    for key in ("name", "admin1", "country", "country_code"):
        if isinstance(value.get(key), str):
            city[key] = value[key].strip()[:80]
    try:
        lat = float(value.get("latitude"))
        lon = float(value.get("longitude"))
    except (TypeError, ValueError):
        return city
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return city
    city["latitude"] = round(lat, 5)
    city["longitude"] = round(lon, 5)
    return city


def normalize(raw: dict | None, base: dict | None = None) -> dict:
    """Merge raw into base and return a valid config. Bad values fall back."""
    base = copy.deepcopy(base if base is not None else DEFAULT_CONFIG)
    if not isinstance(raw, dict):
        return base

    if "city" in raw:
        base["city"] = _clean_city(raw["city"], base["city"])

    if raw.get("language") in ("pt", "en", "it"):
        base["language"] = raw["language"]

    if raw.get("weather_units") in ("metric", "imperial"):
        base["weather_units"] = raw["weather_units"]

    news = raw.get("news")
    if isinstance(news, dict):
        if news.get("mode") in ("local", "international"):
            base["news"]["mode"] = news["mode"]
        if isinstance(news.get("region"), str):
            base["news"]["region"] = news["region"].strip().upper()[:3] or base["news"]["region"]
        if isinstance(news.get("query"), str):
            base["news"]["query"] = news["query"].strip()[:120]

    if raw.get("theme") in THEMES:
        base["theme"] = raw["theme"]

    custom = raw.get("custom_theme")
    if isinstance(custom, dict):
        for key in ("bg", "panel", "accent", "accent2", "text", "muted"):
            if _is_hex(custom.get(key)):
                base["custom_theme"][key] = custom[key].lower()

    base["ticker_speed"] = _clamp_int(raw.get("ticker_speed", base["ticker_speed"]), 15, 200, base["ticker_speed"])
    base["news_font_size"] = _clamp_int(raw.get("news_font_size", base["news_font_size"]), 9, 24, base["news_font_size"])
    base["card_font_scale"] = _clamp_int(raw.get("card_font_scale", base["card_font_scale"]), 70, 110, base["card_font_scale"])
    base["refresh_weather_minutes"] = _clamp_int(
        raw.get("refresh_weather_minutes", base["refresh_weather_minutes"]), 5, 360, base["refresh_weather_minutes"]
    )
    base["refresh_news_minutes"] = _clamp_int(
        raw.get("refresh_news_minutes", base["refresh_news_minutes"]), 5, 360, base["refresh_news_minutes"]
    )
    return base


class ConfigStore:
    def __init__(self, data_dir: Path | None = None):
        self.data_dir = Path(data_dir) if data_dir else DATA_DIR
        self.path = self.data_dir / "config.json"
        self._lock = threading.Lock()
        self._config = self._load()

    def _load(self) -> dict:
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return copy.deepcopy(DEFAULT_CONFIG)
        return normalize(raw)

    @property
    def value(self) -> dict:
        return copy.deepcopy(self._config)

    def update(self, patch: dict) -> dict:
        with self._lock:
            new = normalize(patch, self._config)
            self._config = new
            self._save(new)
            return copy.deepcopy(new)

    def _save(self, cfg: dict) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(prefix="config-", suffix=".json", dir=str(self.data_dir))
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump(cfg, fh, ensure_ascii=False, indent=2)
            os.replace(tmp, self.path)
        except OSError:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise
