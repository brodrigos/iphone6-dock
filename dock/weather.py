"""Weather via Open-Meteo (no API key needed)."""

from __future__ import annotations

import time

import aiohttp

GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
TIMEOUT = aiohttp.ClientTimeout(total=10)

WMO_IT = {
    0: "Cielo sereno",
    1: "Quasi sereno",
    2: "Parzialmente nuvoloso",
    3: "Nuvoloso",
    45: "Nebbia",
    48: "Nebbia gelata",
    51: "Pioviggine debole",
    53: "Pioviggine",
    55: "Pioviggine intensa",
    56: "Pioviggine congelante",
    57: "Pioviggine congelante intensa",
    61: "Pioggia debole",
    63: "Pioggia",
    65: "Pioggia forte",
    66: "Pioggia congelante",
    67: "Pioggia congelante forte",
    71: "Neve debole",
    73: "Neve",
    75: "Neve forte",
    77: "Granelli di neve",
    80: "Rovesci deboli",
    81: "Rovesci",
    82: "Rovesci violenti",
    85: "Rovesci di neve",
    86: "Rovesci di neve forti",
    95: "Temporale",
    96: "Temporale con grandine",
    99: "Forte temporale con grandine",
}

# WMO weather codes -> (pt, en, emoji)
WMO = {
    0: ("Ceu limpo", "Clear sky", "☀️"),
    1: ("Quase limpo", "Mainly clear", "🌤️"),
    2: ("Parcialmente nublado", "Partly cloudy", "⛅"),
    3: ("Nublado", "Overcast", "☁️"),
    45: ("Neblina", "Fog", "🌫️"),
    48: ("Neblina gelada", "Rime fog", "🌫️"),
    51: ("Garoa fraca", "Light drizzle", "🌦️"),
    53: ("Garoa", "Drizzle", "🌦️"),
    55: ("Garoa forte", "Dense drizzle", "🌦️"),
    56: ("Garoa congelante", "Freezing drizzle", "🌧️"),
    57: ("Garoa congelante forte", "Dense freezing drizzle", "🌧️"),
    61: ("Chuva fraca", "Slight rain", "🌧️"),
    63: ("Chuva", "Rain", "🌧️"),
    65: ("Chuva forte", "Heavy rain", "🌧️"),
    66: ("Chuva congelante", "Freezing rain", "🌧️"),
    67: ("Chuva congelante forte", "Heavy freezing rain", "🌧️"),
    71: ("Neve fraca", "Slight snow", "🌨️"),
    73: ("Neve", "Snow", "🌨️"),
    75: ("Neve forte", "Heavy snow", "🌨️"),
    77: ("Graos de neve", "Snow grains", "🌨️"),
    80: ("Pancadas fracas", "Slight showers", "🌦️"),
    81: ("Pancadas", "Showers", "🌦️"),
    82: ("Pancadas fortes", "Violent showers", "⛈️"),
    85: ("Pancadas de neve", "Snow showers", "🌨️"),
    86: ("Pancadas de neve fortes", "Heavy snow showers", "🌨️"),
    95: ("Trovoada", "Thunderstorm", "⛈️"),
    96: ("Trovoada com granizo", "Thunderstorm with hail", "⛈️"),
    99: ("Trovoada com granizo forte", "Heavy thunderstorm with hail", "⛈️"),
}


def describe(code, is_day: bool = True) -> dict:
    key = int(code) if code is not None else -1
    pt, en, emoji = WMO.get(key, ("Tempo", "Weather", "🌡️"))
    it = WMO_IT.get(key, "Tempo")
    if code == 0 and not is_day:
        emoji = "🌙"
    elif code == 1 and not is_day:
        emoji = "🌙"
    return {"pt": pt, "en": en, "it": it, "emoji": emoji}


async def geocode(session: aiohttp.ClientSession, query: str, language: str = "pt") -> list[dict]:
    query = (query or "").strip()
    if len(query) < 2:
        return []
    params = {"name": query, "count": "8", "language": language, "format": "json"}
    async with session.get(GEOCODE_URL, params=params, timeout=TIMEOUT) as resp:
        if resp.status != 200:
            return []
        data = await resp.json(content_type=None)
    results = []
    for item in data.get("results") or []:
        results.append(
            {
                "name": item.get("name"),
                "admin1": item.get("admin1") or "",
                "country": item.get("country") or "",
                "country_code": item.get("country_code") or "",
                "latitude": item.get("latitude"),
                "longitude": item.get("longitude"),
                "timezone": item.get("timezone") or "",
            }
        )
    return results


async def fetch_weather(session: aiohttp.ClientSession, city: dict, units: str = "metric") -> dict:
    imperial = units == "imperial"
    params = {
        "latitude": f"{city['latitude']}",
        "longitude": f"{city['longitude']}",
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        "timezone": "auto",
        "forecast_days": "3",
        "temperature_unit": "fahrenheit" if imperial else "celsius",
        "wind_speed_unit": "mph" if imperial else "kmh",
    }
    async with session.get(FORECAST_URL, params=params, timeout=TIMEOUT) as resp:
        if resp.status != 200:
            raise RuntimeError(f"Open-Meteo HTTP {resp.status}")
        data = await resp.json(content_type=None)

    current = data.get("current") or {}
    daily = data.get("daily") or {}
    code = current.get("weather_code")
    is_day = bool(current.get("is_day", 1))
    desc = describe(code, is_day)
    days = []
    dates = daily.get("time") or []
    for i, day in enumerate(dates[:3]):
        dcode = (daily.get("weather_code") or [None])[i] if i < len(daily.get("weather_code") or []) else None
        ddesc = describe(dcode, True)
        days.append(
            {
                "date": day,
                "code": dcode,
                "emoji": ddesc["emoji"],
                "desc": {"pt": ddesc["pt"], "en": ddesc["en"], "it": ddesc["it"]},
                "max": (daily.get("temperature_2m_max") or [None])[i] if i < len(daily.get("temperature_2m_max") or []) else None,
                "min": (daily.get("temperature_2m_min") or [None])[i] if i < len(daily.get("temperature_2m_min") or []) else None,
                "rain": (daily.get("precipitation_probability_max") or [None])[i]
                if i < len(daily.get("precipitation_probability_max") or [])
                else None,
            }
        )

    return {
        "city": city.get("name", ""),
        "region": city.get("admin1", ""),
        "country": city.get("country", ""),
        "units": units,
        "temp": current.get("temperature_2m"),
        "feels": current.get("apparent_temperature"),
        "humidity": current.get("relative_humidity_2m"),
        "wind": current.get("wind_speed_10m"),
        "code": code,
        "is_day": is_day,
        "emoji": desc["emoji"],
        "desc": {"pt": desc["pt"], "en": desc["en"], "it": desc["it"]},
        "days": days,
        "updated_at": int(time.time()),
    }
