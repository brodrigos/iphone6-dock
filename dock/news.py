"""News headlines from Google News RSS, local or international."""

from __future__ import annotations

import email.utils
import time
import urllib.parse
import xml.etree.ElementTree as ET

import aiohttp

TIMEOUT = aiohttp.ClientTimeout(total=12)

# country code -> (label, hl, ceid)
REGIONS = {
    "BR": ("Brasil", "pt-BR", "BR:pt-419"),
    "PT": ("Portugal", "pt-PT", "PT:pt-150"),
    "US": ("Estados Unidos", "en-US", "US:en"),
    "GB": ("Reino Unido", "en-GB", "GB:en"),
    "CA": ("Canada", "en-CA", "CA:en"),
    "AU": ("Australia", "en-AU", "AU:en"),
    "IN": ("India", "en-IN", "IN:en"),
    "IE": ("Irlanda", "en-IE", "IE:en"),
    "ES": ("Espanha", "es-ES", "ES:es"),
    "AR": ("Argentina", "es-AR", "AR:es-419"),
    "MX": ("Mexico", "es-MX", "MX:es-419"),
    "CL": ("Chile", "es-CL", "CL:es-419"),
    "CO": ("Colombia", "es-CO", "CO:es-419"),
    "FR": ("Franca", "fr-FR", "FR:fr"),
    "DE": ("Alemanha", "de-DE", "DE:de"),
    "IT": ("Italia", "it-IT", "IT:it"),
    "JP": ("Japao", "ja-JP", "JP:ja"),
}

REGION_OPTIONS = [{"code": code, "label": info[0], "hl": info[1]} for code, info in REGIONS.items()]


def build_feed_url(mode: str, region: str, query: str = "") -> str:
    code = region if region in REGIONS else "BR"
    _, hl, ceid = REGIONS[code]
    query = (query or "").strip()
    if query:
        q = urllib.parse.quote(query)
        return f"https://news.google.com/rss/search?q={q}&hl={hl}&gl={code}&ceid={ceid}"
    if mode == "international":
        return f"https://news.google.com/rss/headlines/section/topic/WORLD?hl={hl}&gl={code}&ceid={ceid}"
    return f"https://news.google.com/rss?hl={hl}&gl={code}&ceid={ceid}"


def _parse_date(text: str | None) -> int | None:
    if not text:
        return None
    try:
        dt = email.utils.parsedate_to_datetime(text)
        if dt is None:
            return None
        return int(dt.timestamp())
    except (TypeError, ValueError, IndexError):
        return None


def parse_rss(xml_bytes: bytes, limit: int = 18) -> list[dict]:
    root = ET.fromstring(xml_bytes)
    items = []
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        source = (item.findtext("source") or "").strip()
        if not title:
            continue
        # Google News puts "Headline - Source" in the title.
        if not source and " - " in title:
            title, source = title.rsplit(" - ", 1)
            title = title.strip()
            source = source.strip()
        elif source and title.endswith(" - " + source):
            title = title[: -(len(source) + 3)].strip()
        items.append(
            {
                "title": title,
                "source": source,
                "link": (item.findtext("link") or "").strip(),
                "published": _parse_date(item.findtext("pubDate")),
            }
        )
        if len(items) >= limit:
            break
    return items


async def fetch_news(session: aiohttp.ClientSession, mode: str, region: str, query: str = "") -> dict:
    url = build_feed_url(mode, region, query)
    headers = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) iphone6-dock/1.0"}
    async with session.get(url, timeout=TIMEOUT, headers=headers) as resp:
        if resp.status != 200:
            raise RuntimeError(f"Google News HTTP {resp.status}")
        body = await resp.read()
    items = parse_rss(body)
    if not items:
        raise RuntimeError("Google News feed vazio")
    return {
        "mode": mode,
        "region": region,
        "query": (query or "").strip(),
        "items": items,
        "updated_at": int(time.time()),
    }
