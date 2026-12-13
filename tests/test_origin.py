# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import os
import unittest
from importlib import reload
from unittest.mock import patch

from fastapi import HTTPException
from starlette.requests import Request

from backend.airea_api.core import config
from backend.airea_api.api import dependencies


def make_request(origin: str) -> Request:
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/api/auth/login",
            "scheme": "http",
            "server": ("127.0.0.1", 8000),
            "client": ("127.0.0.1", 50000),
            "headers": [
                (b"content-type", b"application/json"),
                (b"origin", origin.encode("ascii")),
            ],
        }
    )


class SameOriginTests(unittest.TestCase):
    def test_render_url_is_used_when_no_public_origin_is_configured(self):
        render_url = "https://airea-observatorio-metropolitano-de.onrender.com"
        try:
            with patch.dict(
                os.environ,
                {
                    "AIREA_PUBLIC_ORIGIN": "",
                    "AIREA_PUBLIC_ORIGINS": "",
                    "RENDER_EXTERNAL_URL": render_url,
                },
            ):
                loaded_config = reload(config)
                self.assertEqual(loaded_config.PUBLIC_ORIGIN, render_url)
                self.assertEqual(loaded_config.PUBLIC_ORIGINS, (render_url,))
        finally:
            reload(config)

    def test_local_frontend_and_backend_origins_are_allowed(self):
        allowed_origins = (
            "http://127.0.0.1:8000",
            "http://localhost:8000",
            "http://127.0.0.1:3000",
            "http://localhost:3000",
        )
        with patch.object(dependencies, "PUBLIC_ORIGINS", allowed_origins):
            for origin in allowed_origins:
                with self.subTest(origin=origin):
                    dependencies.verify_same_origin(make_request(origin))

    def test_unconfigured_origin_remains_rejected(self):
        allowed_origins = ("http://127.0.0.1:8000",)
        with (
            patch.object(dependencies, "PUBLIC_ORIGINS", allowed_origins),
            self.assertRaises(HTTPException) as raised,
        ):
            dependencies.verify_same_origin(
                make_request("https://untrusted.example")
            )

        self.assertEqual(raised.exception.status_code, 403)
