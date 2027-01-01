import io
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from dock import config as config_mod
from dock import news, updater, weather
from dock.collectors import Collector, _parse_dmidecode_memory, rapl_watts


class ConfigTests(unittest.TestCase):
    def test_defaults_are_valid(self):
        cfg = config_mod.normalize({})
        self.assertEqual(cfg["theme"], "neon")
        self.assertEqual(cfg["language"], "pt")
        self.assertEqual(cfg["news"]["mode"], "local")
        self.assertIn("latitude", cfg["city"])

    def test_partial_patch_keeps_other_fields(self):
        base = config_mod.normalize({})
        new = config_mod.normalize({"theme": "amber"}, base)
        self.assertEqual(new["theme"], "amber")
        self.assertEqual(new["city"], base["city"])

    def test_language(self):
        self.assertEqual(config_mod.normalize({})["language"], "pt")
        self.assertEqual(config_mod.normalize({"language": "en"})["language"], "en")
        self.assertEqual(config_mod.normalize({"language": "it"})["language"], "it")
        self.assertEqual(config_mod.normalize({"language": "fr"})["language"], "pt")
        self.assertEqual(config_mod.normalize({})["city"]["name"], "Brookfield")
        self.assertEqual(config_mod.normalize({})["news"]["region"], "US")

    def test_bad_values_fall_back(self):
        cfg = config_mod.normalize(
            {
                "language": "klingon",
                "theme": "nope",
                "weather_units": "kelvin",
                "ticker_speed": 9999,
                "news": {"mode": "mars", "region": "zzz", "query": " x "},
                "custom_theme": {"accent": "red", "bg": "#112233"},
                "city": {"latitude": 200, "longitude": 0, "name": "A"},
            }
        )
        self.assertEqual(cfg["language"], "pt")
        self.assertEqual(cfg["theme"], "neon")
        self.assertEqual(cfg["weather_units"], "metric")
        self.assertEqual(cfg["ticker_speed"], 200)
        self.assertEqual(cfg["news"]["mode"], "local")
        self.assertEqual(cfg["news"]["region"], "ZZZ")
        self.assertEqual(cfg["news"]["query"], "x")
        self.assertEqual(cfg["custom_theme"]["accent"], config_mod.DEFAULT_CONFIG["custom_theme"]["accent"])
        self.assertEqual(cfg["custom_theme"]["bg"], "#112233")
        # Invalid coordinates are ignored; the default coordinates stay.
        self.assertEqual(cfg["city"]["latitude"], config_mod.DEFAULT_CONFIG["city"]["latitude"])

    def test_news_font_size(self):
        self.assertEqual(config_mod.normalize({})["news_font_size"], 12)
        self.assertEqual(config_mod.normalize({"news_font_size": 18})["news_font_size"], 18)
        self.assertEqual(config_mod.normalize({"news_font_size": 2})["news_font_size"], 9)
        self.assertEqual(config_mod.normalize({"news_font_size": 99})["news_font_size"], 24)

    def test_card_font_scale(self):
        self.assertEqual(config_mod.normalize({})["card_font_scale"], 100)
        self.assertEqual(config_mod.normalize({"card_font_scale": 110})["card_font_scale"], 110)
        self.assertEqual(config_mod.normalize({"card_font_scale": 10})["card_font_scale"], 70)
        self.assertEqual(config_mod.normalize({"card_font_scale": 999})["card_font_scale"], 110)

    def test_store_roundtrip(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = config_mod.ConfigStore(Path(tmp))
            store.update({"theme": "ocean", "language": "it", "news": {"region": "IT", "mode": "international"}})
            again = config_mod.ConfigStore(Path(tmp)).value
            self.assertEqual(again["theme"], "ocean")
            self.assertEqual(again["language"], "it")
            self.assertEqual(again["news"]["region"], "IT")
            self.assertEqual(again["news"]["mode"], "international")


class NewsTests(unittest.TestCase):
    SAMPLE = b"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Top</title>
<item><title>Manchete um - Fonte A</title><source url="https://a">Fonte A</source><link>https://x/1</link>
<pubDate>Wed, 31 Dec 2026 12:00:00 GMT</pubDate></item>
<item><title>Outra manchete - Fonte B</title><link>https://x/2</link></item>
</channel></rss>"""

    def test_urls(self):
        local = news.build_feed_url("local", "BR")
        self.assertIn("hl=pt-BR", local)
        self.assertIn("gl=BR", local)
        self.assertIn("ceid=BR:pt-419", local)
        world = news.build_feed_url("international", "US")
        self.assertIn("/headlines/section/topic/WORLD", world)
        self.assertIn("hl=en-US", world)
        search = news.build_feed_url("local", "BR", "futebol")
        self.assertIn("/rss/search?q=futebol", search)
        # Unknown region falls back to BR.
        self.assertIn("gl=BR", news.build_feed_url("local", "??"))

    def test_parse_rss(self):
        items = news.parse_rss(self.SAMPLE)
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]["title"], "Manchete um")
        self.assertEqual(items[0]["source"], "Fonte A")
        self.assertIsNotNone(items[0]["published"])
        self.assertEqual(items[1]["title"], "Outra manchete")
        self.assertEqual(items[1]["source"], "Fonte B")


class WeatherTests(unittest.TestCase):
    def test_describe(self):
        self.assertEqual(weather.describe(0, True)["emoji"], "☀️")
        self.assertEqual(weather.describe(0, False)["emoji"], "🌙")
        self.assertEqual(weather.describe(63, True)["pt"], "Chuva")
        self.assertEqual(weather.describe(63, True)["en"], "Rain")
        self.assertEqual(weather.describe(63, True)["it"], "Pioggia")
        self.assertEqual(weather.describe(999, True)["emoji"], "🌡️")


class CollectorTests(unittest.TestCase):
    SAMPLE = (
        "Handle 0x000A, DMI type 16, 23 bytes\nPhysical Memory Array\n\tError Correction Type: None\n\n"
        "Handle 0x000B, DMI type 17, 84 bytes\nMemory Device\n\tSize: No Module Installed\n\tLocator: DIMM 0\n\tType: Unknown\n\n"
        "Handle 0x000C, DMI type 17, 84 bytes\nMemory Device\n\tSize: 16 GiB\n\tLocator: DIMM 1\n\tType: DDR4\n\n"
        "Handle 0x000D, DMI type 17, 84 bytes\nMemory Device\n\tSize: 8 GiB\n\tLocator: DIMM 2\n\tType: DDR4\n\n"
    )

    def test_parse_ram_slots(self):
        slots = _parse_dmidecode_memory(self.SAMPLE)
        self.assertEqual(len(slots), 3)
        self.assertFalse(slots[0]["used"])
        self.assertIsNone(slots[0]["size_gb"])
        self.assertTrue(slots[1]["used"])
        self.assertEqual(slots[1]["size_gb"], 16)
        self.assertEqual(slots[2]["size_gb"], 8)
        self.assertEqual(slots[1]["label"], "DIMM 1")

    def test_rapl_watts(self):
        # 10 J in 2 s = 5 W
        self.assertEqual(rapl_watts(1_000_000, 10.0, 11_000_000, 12.0, 100_000_000), 5.0)
        # Counter wrap adds the max range.
        self.assertEqual(rapl_watts(99_000_000, 10.0, 1_000_000, 11.0, 100_000_000), 2.0)
        self.assertIsNone(rapl_watts(1, 10.0, 2, 10.0, 100))
        self.assertIsNone(rapl_watts(None, 10.0, 2, 11.0, 100))
        self.assertIsNone(rapl_watts(5, 10.0, 2, 11.0, None))

    def test_sample_shape(self):
        c = Collector()
        data = c.sample()
        for key in ("cpu", "ram", "disks", "net", "uptime", "processes"):
            self.assertIn(key, data)
        self.assertIn("percent", data["cpu"])
        self.assertIn("power", data["cpu"])
        self.assertGreater(len(data["cpu"]["per_core"]), 0)
        self.assertEqual(len(c.history["cpu"]), 1)
        self.assertIsInstance(data["ram"]["slots"], list)
        for disk in data["disks"]:
            for key in ("name", "mount", "kind", "total_gb", "used_gb", "percent"):
                self.assertIn(key, disk)


class UpdaterTests(unittest.TestCase):
    def test_pending_update(self):
        release = {"tag": "v1.2.3", "assets": [{"name": updater.ASSET_NAME, "url": "https://x"}]}
        with mock.patch.object(updater, "latest_release", return_value=release):
            with mock.patch.object(updater, "INSTALLED_FILE", Path("/tmp/nonexistent-installed-release-xyz")):
                info = updater.pending_update()
                self.assertTrue(info["available"])
                self.assertEqual(info["latest"], "v1.2.3")
            with tempfile.TemporaryDirectory() as tmp:
                f = Path(tmp) / "installed"
                f.write_text("v1.2.3\n")
                with mock.patch.object(updater, "INSTALLED_FILE", f):
                    self.assertFalse(updater.pending_update()["available"])

    def test_safe_extract_blocks_traversal(self):
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz") as tar:
            info = tarfile.TarInfo("../evil.txt")
            payload = b"x"
            info.size = len(payload)
            tar.addfile(info, io.BytesIO(payload))
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(RuntimeError):
                updater._safe_extract(buf.getvalue(), Path(tmp))

    def test_safe_extract_accepts_package(self):
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz") as tar:
            info = tarfile.TarInfo("pkg/dock/a.py")
            payload = b"print(1)\n"
            info.size = len(payload)
            tar.addfile(info, io.BytesIO(payload))
        with tempfile.TemporaryDirectory() as tmp:
            updater._safe_extract(buf.getvalue(), Path(tmp))
            self.assertTrue((Path(tmp) / "pkg" / "dock" / "a.py").exists())


if __name__ == "__main__":
    unittest.main()
