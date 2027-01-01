import json
import tempfile
import unittest
from pathlib import Path

from aiohttp.test_utils import AioHTTPTestCase

from dock.config import ConfigStore
from dock.server import create_app


class ServerTests(AioHTTPTestCase):
    async def get_application(self):
        self.tmp = tempfile.TemporaryDirectory()
        store = ConfigStore(Path(self.tmp.name))
        app = create_app(store)
        # Avoid real network calls in tests.
        from dock.server import DockServer

        async def noop(self):
            return None

        DockServer.refresh_weather = noop
        DockServer.refresh_news = noop
        return app

    async def tearDownAsync(self):
        await super().tearDownAsync()
        self.tmp.cleanup()

    async def test_index_and_config_page(self):
        resp = await self.client.get("/")
        self.assertEqual(resp.status, 200)
        body = await resp.text()
        self.assertIn("ticker-track", body)
        resp = await self.client.get("/config")
        self.assertEqual(resp.status, 200)
        body = await resp.text()
        self.assertIn("language", body)

    async def test_api_config_and_geocode_validation(self):
        resp = await self.client.get("/api/config")
        data = await resp.json()
        self.assertIn("config", data)
        self.assertIn("regions", data)
        self.assertIn("urls", data)

        resp = await self.client.post(
            "/api/config", json={"theme": "amber", "language": "en", "news": {"mode": "international", "region": "US"}}
        )
        data = await resp.json()
        self.assertTrue(data["ok"])
        self.assertEqual(data["config"]["theme"], "amber")
        self.assertEqual(data["config"]["language"], "en")
        self.assertEqual(data["config"]["news"]["region"], "US")

        resp = await self.client.get("/api/geocode?q=a")
        data = await resp.json()
        self.assertEqual(data["results"], [])

        resp = await self.client.get("/api/health")
        data = await resp.json()
        self.assertTrue(data["ok"])

    async def test_websocket_state(self):
        async with self.client.ws_connect("/ws") as ws:
            msg = await ws.receive()
            data = json.loads(msg.data)
            self.assertEqual(data["t"], "state")
            self.assertIn("server_time", data)
            self.assertIn("language", data["config"])


if __name__ == "__main__":
    unittest.main()
