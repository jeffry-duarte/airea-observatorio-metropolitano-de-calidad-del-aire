# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import os
from pathlib import Path

from dotenv import load_dotenv


_config_dir = Path(__file__).resolve().parent.parent
_env_candidates = [
    _config_dir / ".env",
    _config_dir.parent / ".env",
]
for env_path in _env_candidates:
    if env_path.is_file():
        load_dotenv(env_path)
        break

PROJECT_ROOT = Path(__file__).resolve().parents[3]
IS_PRODUCTION = os.getenv("NODE_ENV", "").lower() == "production"
HOST = os.getenv("HOST", "0.0.0.0" if IS_PRODUCTION else "127.0.0.1")
PORT = int(os.getenv("PORT", "3000" if IS_PRODUCTION else "8000"))
DATABASE_PATH = Path(
    os.getenv("AIREA_DB_PATH", str(PROJECT_ROOT / "data" / "airea.sqlite"))
).expanduser()
if not DATABASE_PATH.is_absolute():
    DATABASE_PATH = (PROJECT_ROOT / DATABASE_PATH).resolve()
SUPABASE_DATABASE_URL = (
    os.getenv("DATABASE_URL")
    or os.getenv("SUPABASE_DATABASE_URL")
    or ""
).strip()
SUPABASE_AUTH_URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_AUTH_KEY = os.getenv("SUPABASE_ANON_KEY", "").strip() or os.getenv(
    "SUPABASE_PUBLISHABLE_KEY", ""
).strip()
TEST_DATABASE_URL = os.getenv("AIREA_TEST_DATABASE_URL", "").strip()

PUBLIC_ORIGIN = (
    os.getenv("FRONTEND_URL")
    or os.getenv("AIREA_PUBLIC_ORIGIN")
    or os.getenv("RENDER_EXTERNAL_URL", "")
).rstrip("/")
PUBLIC_ORIGINS = tuple(
    origin.strip().rstrip("/")
    for origin in (
        os.getenv("AIREA_PUBLIC_ORIGINS")
        or os.getenv("FRONTEND_URL")
        or ""
    ).split(",")
    if origin.strip()
)
if not PUBLIC_ORIGINS and PUBLIC_ORIGIN:
    PUBLIC_ORIGINS = (PUBLIC_ORIGIN,)
ADMIN_SETUP_TOKEN = os.getenv("AIREA_ADMIN_SETUP_TOKEN", "")
SECURE_COOKIES = os.getenv(
    "AIREA_SECURE_COOKIES", "true" if IS_PRODUCTION else "false"
).lower() in {"1", "true", "yes", "on"}
API_DOCS_ENABLED = os.getenv("AIREA_API_DOCS_ENABLED", "false").lower() in {
    "1",
    "true",
    "yes",
    "on",
}
SESSION_COOKIE = "airea_session"
SESSION_LIFETIME_SECONDS = 60 * 60 * 24
JWT_SECRET = os.getenv("SECRET_KEY") or os.getenv("AIREA_JWT_SECRET", "")
ALLOWED_HEALTH_PROFILES = {"general", "cyclist", "respiratory", "elderly"}
SUPERADMIN_EMAIL = "duartecarrascal42@gmail.com"
EMAIL_PATTERN = r"^[^\s@]+@[^\s@]+\.[^\s@]+$"
OPEN_METEO_API_KEY = os.getenv("OPEN_METEO_API_KEY", "").strip()
AIR_QUALITY_API = (
    "https://customer-api.open-meteo.com/v1/air-quality"
    if OPEN_METEO_API_KEY
    else "https://air-quality-api.open-meteo.com/v1/air-quality"
)
FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"
