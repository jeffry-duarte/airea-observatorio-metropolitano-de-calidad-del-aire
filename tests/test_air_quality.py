# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

_test_directory = tempfile.TemporaryDirectory(prefix="airea-air-tests-")
os.environ["AIREA_TEST_MODE"] = "1"
os.environ["AIREA_TEST_DATABASE_URL"] = (
    f"sqlite:///{(Path(_test_directory.name) / 'test.sqlite').as_posix()}"
)
os.environ["AIREA_ADMIN_SETUP_TOKEN"] = "test-admin-setup-token"
os.environ["AIREA_PUBLIC_ORIGIN"] = "https://testserver"
os.environ["AIREA_PUBLIC_ORIGINS"] = "https://testserver"
os.environ["AIREA_JWT_SECRET"] = "test-secret-with-at-least-32-bytes-long"
os.environ["AIREA_API_DOCS_ENABLED"] = "true"
os.environ["NODE_ENV"] = "production"

from backend.airea_api.api.routes import air_quality


class FakeResponse:
    def __init__(self, status_code: int, payload: dict):
        self.status_code = status_code
        self.is_success = 200 <= status_code < 300
        self.payload = payload

    def json(self):
        return self.payload


class FakeAirQualityClient:
    responses: list[FakeResponse] = []
    requests: list[tuple[str, dict[str, str]]] = []

    def __init__(self, timeout: int):
        self.timeout = timeout

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False

    async def get(self, url: str, *, params: dict[str, str]):
        type(self).requests.append((url, params.copy()))
        return type(self).responses.pop(0)


class AirQualityRouteTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        air_quality._cache.clear()
        FakeAirQualityClient.responses = []
        FakeAirQualityClient.requests = []

    async def test_customer_key_is_backend_only_and_cached_data_survives_429(self):
        payload = {"current": {"time": "2026-12-03T13:00", "us_aqi": 52}}
        FakeAirQualityClient.responses = [
            FakeResponse(200, payload),
            FakeResponse(429, {}),
        ]

        with (
            patch.object(
                air_quality,
                "AIR_QUALITY_API",
                "https://customer-api.open-meteo.com/v1/air-quality",
            ),
            patch.object(air_quality, "OPEN_METEO_API_KEY", "test-api-key"),
            patch.object(air_quality.httpx, "AsyncClient", FakeAirQualityClient),
        ):
            first = await air_quality.get_air_quality("4.7", "-74.1")
            cached = await air_quality.get_air_quality("4.7", "-74.1")
            self.assertEqual(len(FakeAirQualityClient.requests), 1)
            self.assertEqual(
                FakeAirQualityClient.requests[0][0],
                "https://customer-api.open-meteo.com/v1/air-quality",
            )
            self.assertEqual(
                FakeAirQualityClient.requests[0][1]["apikey"],
                "test-api-key",
            )

            cache_key = air_quality._cache_key(FakeAirQualityClient.requests[0][1])
            _, stale_until, cached_payload = air_quality._cache[cache_key]
            air_quality._cache[cache_key] = (
                time.monotonic() - 1,
                stale_until,
                cached_payload,
            )
            stale = await air_quality.get_air_quality("4.7", "-74.1")

        self.assertEqual(first, payload)
        self.assertEqual(cached, payload)
        self.assertEqual(stale, payload)
        self.assertEqual(len(FakeAirQualityClient.requests), 2)

    async def test_free_endpoint_does_not_send_an_api_key(self):
        FakeAirQualityClient.responses = [FakeResponse(200, {"current": {}})]

        with (
            patch.object(
                air_quality,
                "AIR_QUALITY_API",
                "https://air-quality-api.open-meteo.com/v1/air-quality",
            ),
            patch.object(air_quality, "OPEN_METEO_API_KEY", ""),
            patch.object(air_quality.httpx, "AsyncClient", FakeAirQualityClient),
        ):
            await air_quality.get_air_quality("4.7", "-74.1")

        self.assertNotIn("apikey", FakeAirQualityClient.requests[0][1])
