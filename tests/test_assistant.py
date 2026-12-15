# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException

from backend.airea_api.api.routes import assistant


class FakeResponse:
    def __init__(
        self,
        *,
        is_success: bool = True,
        status_code: int = 200,
        payload: dict | None = None,
    ):
        self.is_success = is_success
        self.status_code = status_code
        self.payload = payload or {}

    def json(self):
        return self.payload


class FakeGeminiClient:
    response = None
    request_params = None
    request_json = None

    def __init__(self, timeout: int):
        self.timeout = timeout

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False

    async def post(self, _url: str, *, params: dict, json: dict, **_kwargs):
        type(self).request_params = params
        type(self).request_json = json
        return self.response


class AssistantGeminiTests(unittest.IsolatedAsyncioTestCase):
    def test_local_answer_explains_aqi_52(self):
        answer = assistant.build_local_answer([
            assistant.ChatMessage(role="user", content="¿Qué significa AQI 52?")
        ])
        self.assertIn("AQI 52", answer)
        self.assertIn("Aceptable", answer)
        self.assertIn("estimado", answer)

    def test_local_answer_only_uses_the_latest_user_message(self):
        answer = assistant.build_local_answer([
            assistant.ChatMessage(role="user", content="¿Qué significa AQI 52?"),
            assistant.ChatMessage(role="assistant", content="Es una calidad aceptable."),
            assistant.ChatMessage(role="user", content="¿Qué recomendaciones tienes para hoy?"),
        ])

        self.assertIsNone(answer)

    def test_local_answer_explains_map_usage(self):
        answer = assistant.build_local_answer([
            assistant.ChatMessage(role="user", content="¿Cómo usar el mapa?")
        ])
        self.assertIn("1)", answer)
        self.assertIn("Bogotá", answer)
        self.assertIn("Cundinamarca", answer)

    async def test_status_uses_gemini_key(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=True):
            status = assistant.assistant_status()

        self.assertTrue(status["configured"])
        self.assertEqual(status["provider"], "gemini")
        self.assertEqual(status["model"], "gemini-flash-lite-latest")

    async def test_status_prefers_gemini_when_both_providers_are_configured(self):
        with patch.dict(os.environ, {
            "GEMINI_API_KEY": "gemini-test-key",
            "OPENAI_API_KEY": "openai-test-key",
        }, clear=True):
            status = assistant.assistant_status()

        self.assertEqual(status["provider"], "gemini")

    async def test_status_reports_unconfigured_without_keys(self):
        with patch.dict(os.environ, {}, clear=True):
            status = assistant.assistant_status()

        self.assertFalse(status["configured"])
        self.assertIsNone(status["provider"])
        self.assertIsNone(status["model"])

    async def test_gemini_success_response_is_returned(self):
        client = FakeGeminiClient
        client.response = FakeResponse(payload={
            "candidates": [{
                "content": {"parts": [
                    {"text": "Respuesta de prueba"},
                    {"inlineData": {"mimeType": "image/png", "data": "ignored"}},
                    {"text": "con información adicional"},
                ]}
            }]
        })

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=True),
            patch.object(assistant.httpx, "AsyncClient", client),
        ):
            result = await assistant.chat(
                assistant.ChatRequest(
                    messages=[assistant.ChatMessage(role="user", content="Hola")]
                )
            )

        self.assertEqual(
            result["answer"],
            "Respuesta de prueba\ncon información adicional",
        )
        self.assertEqual(client.request_params["key"], "test-key")

    async def test_gemini_receives_place_specific_air_quality_context(self):
        client = FakeGeminiClient
        client.response = FakeResponse(payload={
            "candidates": [{
                "content": {"parts": [{"text": "Respuesta contextual de Gemini"}]}
            }]
        })

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=True),
            patch.object(assistant.httpx, "AsyncClient", client),
        ):
            result = await assistant.chat(
                assistant.ChatRequest(
                    messages=[assistant.ChatMessage(
                        role="user", content="¿Cómo está el aire en Soacha?"
                    )],
                    airQualityContext={
                        "placeName": "Soacha, Cundinamarca",
                        "time": "2026-12-14T20:00",
                        "usAqi": 73,
                        "pm25": 21.4,
                    },
                )
            )

        self.assertEqual(result["answer"], "Respuesta contextual de Gemini")
        system_instruction = client.request_json["systemInstruction"]["parts"][0]["text"]
        self.assertIn("Soacha, Cundinamarca", system_instruction)
        self.assertIn("US AQI 73", system_instruction)
        self.assertIn("PM2.5 21.4 µg/m³", system_instruction)
        self.assertIn("no le pidas a la persona buscar en el mapa", system_instruction)
        self.assertIn("La aplicación ya abrió este lugar en el mapa", system_instruction)

    async def test_gemini_ignores_initial_assistant_greeting(self):
        client = FakeGeminiClient
        client.response = FakeResponse(payload={
            "candidates": [{
                "content": {"parts": [{"text": "Respuesta de prueba"}]}
            }]
        })

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=True),
            patch.object(assistant.httpx, "AsyncClient", client),
        ):
            await assistant.chat(
                assistant.ChatRequest(messages=[
                    assistant.ChatMessage(
                        role="assistant",
                        content="Hola, puedo ayudarte con AIREA.",
                    ),
                    assistant.ChatMessage(
                        role="user",
                        content="¿Cómo me preparo antes de salir?",
                    ),
                ])
            )

        contents = client.request_json["contents"]
        self.assertEqual(contents[0]["role"], "user")
        self.assertEqual(
            contents[0]["parts"][0]["text"],
            "¿Cómo me preparo antes de salir?",
        )

    async def test_gemini_rate_limit_suggests_retry(self):
        client = FakeGeminiClient
        client.response = FakeResponse(is_success=False, status_code=429)

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=True),
            patch.object(assistant.httpx, "AsyncClient", client),
            self.assertRaises(HTTPException) as raised,
        ):
            await assistant.chat(
                assistant.ChatRequest(
                    messages=[assistant.ChatMessage(role="user", content="Hola")]
                )
            )

        self.assertEqual(raised.exception.status_code, 503)
        self.assertIn("límite temporal", raised.exception.detail)

    async def test_gemini_rejected_key_reports_authentication_error(self):
        client = FakeGeminiClient
        client.response = FakeResponse(is_success=False, status_code=401)

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=True),
            patch.object(assistant.httpx, "AsyncClient", client),
            self.assertRaises(HTTPException) as raised,
        ):
            await assistant.chat(
                assistant.ChatRequest(
                    messages=[assistant.ChatMessage(role="user", content="Hola")]
                )
            )

        self.assertEqual(raised.exception.status_code, 503)
        self.assertIn("rechazó la clave API", raised.exception.detail)
        self.assertIn("GEMINI_API_KEY", raised.exception.detail)
