# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import asyncio
import logging
import math
from time import monotonic
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query

from backend.airea_api.core.config import AIR_QUALITY_API, OPEN_METEO_API_KEY
from backend.airea_api.core.rate_limit import rate_limit


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["air quality"])
_CACHE_TTL_SECONDS = 300
_STALE_CACHE_TTL_SECONDS = 3600
_FORECAST_CACHE_TTL_SECONDS = 3600
_STALE_FORECAST_CACHE_TTL_SECONDS = 21600
_CACHE_MAX_ENTRIES = 128
_cache: dict[
    tuple[str, tuple[tuple[str, str], ...]],
    tuple[float, float, Any],
] = {}
_cache_lock = asyncio.Lock()
AIR_QUALITY_FIELDS = (
    "pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi"
)


def _cache_key(
    params: dict[str, str],
) -> tuple[str, tuple[tuple[str, str], ...]]:
    return (
        AIR_QUALITY_API,
        tuple(sorted(
            (key, value)
            for key, value in params.items()
            if key != "apikey"
        )),
    )


def _prune_cache(now: float) -> None:
    expired_keys = [
        key for key, (_, stale_until, _) in _cache.items()
        if stale_until <= now
    ]
    for key in expired_keys:
        del _cache[key]
    if len(_cache) > _CACHE_MAX_ENTRIES:
        oldest_keys = sorted(
            _cache,
            key=lambda key: _cache[key][1],
        )[:len(_cache) - _CACHE_MAX_ENTRIES]
        for key in oldest_keys:
            del _cache[key]


async def _fetch_open_meteo(
    params: dict[str, str],
    *,
    cache_ttl_seconds: int,
    stale_cache_ttl_seconds: int,
    unavailable_detail: str,
    description: str,
) -> Any:
    key = _cache_key(params)
    now = monotonic()
    cached = _cache.get(key)
    if cached and cached[0] > now:
        return cached[2]

    async with _cache_lock:
        now = monotonic()
        cached = _cache.get(key)
        if cached and cached[0] > now:
            return cached[2]

        try:
            async with httpx.AsyncClient(timeout=10) as client:
                upstream = await client.get(AIR_QUALITY_API, params=params)
        except httpx.HTTPError as error:
            logger.warning(
                "Open-Meteo no respondió para %s (%s).",
                description,
                type(error).__name__,
            )
            if cached and cached[1] > now:
                logger.warning("Se usará el último dato almacenado para %s.", description)
                return cached[2]
            raise HTTPException(
                status_code=502,
                detail=unavailable_detail,
            ) from error

        if not upstream.is_success:
            logger.warning(
                "Open-Meteo respondió HTTP %s para %s.",
                upstream.status_code,
                description,
            )
            if upstream.status_code == 429 or upstream.status_code >= 500:
                if cached and cached[1] > now:
                    logger.warning(
                        "Se usará el último dato almacenado para %s.",
                        description,
                    )
                    return cached[2]
            raise HTTPException(
                status_code=502,
                detail=unavailable_detail,
            )
        try:
            payload = upstream.json()
        except ValueError as error:
            logger.warning("Open-Meteo devolvió JSON no válido para %s.", description)
            if cached and cached[1] > now:
                logger.warning("Se usará el último dato almacenado para %s.", description)
                return cached[2]
            raise HTTPException(
                status_code=502,
                detail=unavailable_detail,
            ) from error

        now = monotonic()
        _cache[key] = (
            now + cache_ttl_seconds,
            now + stale_cache_ttl_seconds,
            payload,
        )
        _prune_cache(now)
        return payload


def validate_coordinates(value: str, minimum: float, maximum: float) -> list[str]:
    coordinates = value.split(",")
    if not 1 <= len(coordinates) <= 50:
        raise HTTPException(status_code=400, detail="Ubicaciones no válidas.")
    for coordinate in coordinates:
        if not coordinate or len(coordinate) > 20:
            raise HTTPException(status_code=400, detail="Ubicaciones no válidas.")
        try:
            number = float(coordinate)
        except ValueError as error:
            raise HTTPException(
                status_code=400, detail="Ubicaciones no válidas."
            ) from error
        if not math.isfinite(number) or not minimum <= number <= maximum:
            raise HTTPException(status_code=400, detail="Ubicaciones no válidas.")
    return coordinates


@router.get(
    "/air-quality",
    dependencies=[Depends(rate_limit(60, 60))],
)
async def get_air_quality(
    latitude: str = Query(),
    longitude: str = Query(),
) -> Any:
    latitudes = validate_coordinates(latitude, -90, 90)
    longitudes = validate_coordinates(longitude, -180, 180)
    if len(latitudes) != len(longitudes):
        raise HTTPException(status_code=400, detail="Ubicaciones no válidas.")

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": AIR_QUALITY_FIELDS,
        "timezone": "America/Bogota",
    }
    if OPEN_METEO_API_KEY:
        params["apikey"] = OPEN_METEO_API_KEY
    return await _fetch_open_meteo(
        params,
        cache_ttl_seconds=_CACHE_TTL_SECONDS,
        stale_cache_ttl_seconds=_STALE_CACHE_TTL_SECONDS,
        unavailable_detail="La fuente de calidad del aire no está disponible.",
        description="la calidad del aire",
    )


@router.get(
    "/air-quality/forecast",
    dependencies=[Depends(rate_limit(30, 60))],
)
async def get_air_quality_forecast(
    latitude: str = Query(),
    longitude: str = Query(),
) -> Any:
    latitudes = validate_coordinates(latitude, -90, 90)
    longitudes = validate_coordinates(longitude, -180, 180)
    if len(latitudes) != 1 or len(longitudes) != 1:
        raise HTTPException(status_code=400, detail="Ubicación no válida.")

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": "pm2_5,us_aqi",
        "forecast_days": "5",
        "timezone": "America/Bogota",
    }
    if OPEN_METEO_API_KEY:
        params["apikey"] = OPEN_METEO_API_KEY
    return await _fetch_open_meteo(
        params,
        cache_ttl_seconds=_FORECAST_CACHE_TTL_SECONDS,
        stale_cache_ttl_seconds=_STALE_FORECAST_CACHE_TTL_SECONDS,
        unavailable_detail="El pronóstico de calidad del aire no está disponible.",
        description="el pronóstico de calidad del aire",
    )
