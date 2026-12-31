"""iPhone 6 Dock: PC monitor, clock, weather and news for an old iPhone."""

from pathlib import Path

__all__ = ["APP_DIR", "read_version"]

APP_DIR = Path(__file__).resolve().parent.parent


def read_version() -> str:
    try:
        return (APP_DIR / "VERSION").read_text(encoding="utf-8").strip() or "0.0.0"
    except OSError:
        return "0.0.0"
