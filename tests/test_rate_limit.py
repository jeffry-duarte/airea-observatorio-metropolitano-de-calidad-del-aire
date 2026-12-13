# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import importlib
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from starlette.requests import Request


rate_limit_module = importlib.import_module(
    "backend.airea_api.core.rate_limit"
)


def make_request(path: str) -> Request:
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": path,
            "scheme": "http",
            "server": ("127.0.0.1", 8000),
            "client": ("127.0.0.1", 50000),
            "headers": [],
        }
    )


class RateLimitTests(unittest.TestCase):
    def test_scoped_limit_is_shared_across_route_aliases(self):
        with patch.object(rate_limit_module, "_request_counts", {}):
            login_limit = rate_limit_module.rate_limit(
                1, 60, scope="login", detail="Login is temporarily limited."
            )
            login_limit(make_request("/api/auth/login"))

            with self.assertRaises(HTTPException) as raised:
                login_limit(make_request("/login"))

        self.assertEqual(raised.exception.status_code, 429)
        self.assertEqual(
            raised.exception.detail, "Login is temporarily limited."
        )
        self.assertGreater(int(raised.exception.headers["Retry-After"]), 0)
