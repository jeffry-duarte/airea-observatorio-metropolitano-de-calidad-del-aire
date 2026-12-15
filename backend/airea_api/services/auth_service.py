# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import re
import secrets
import time
from collections.abc import Mapping
from typing import Any
from urllib.parse import urlencode

import httpx
from sqlalchemy.engine import Connection, Transaction
from sqlalchemy.exc import IntegrityError

from backend.airea_api.core.config import (
    ADMIN_SETUP_TOKEN,
    ALLOWED_HEALTH_PROFILES,
    EMAIL_PATTERN,
    SUPERADMIN_EMAIL,
    SUPABASE_AUTH_KEY,
    SUPABASE_AUTH_URL,
)
from backend.airea_api.core.security import (
    constant_time_equal,
    create_access_token,
    decode_access_token,
    hash_token,
    new_admin_invite_token,
    verify_password,
)
from backend.airea_api.repositories import invitations, sessions, users
from backend.airea_api.schemas.auth import (
    BootstrapAdminRequest,
    ProfileUpdateRequest,
    RegisterRequest,
)
from backend.airea_api.services.errors import ServiceError


def serialize_user(row: Mapping[str, Any]) -> dict[str, str | bool]:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "locality": row["locality"],
        "favoriteStationId": row["favorite_station_id"],
        "healthProfile": row["health_profile"],
        "notificationsEnabled": bool(row["notifications_enabled"]),
        "role": row["role"],
        "avatarColor": "#14532d" if row["role"] in {"admin", "superadmin"} else "#0F172A",
    }


def _normalize_registration(payload: RegisterRequest) -> dict:
    name = payload.name.strip()
    email = payload.email.strip().lower()
    locality = payload.locality.strip()
    station_id = payload.favoriteStationId.strip()
    if not 2 <= len(name) <= 100 or not re.fullmatch(EMAIL_PATTERN, email) or len(email) > 254:
        raise ServiceError(400, "Revisa tu nombre y correo electrónico.")
    if not 12 <= len(payload.password) <= 256:
        raise ServiceError(400, "La contraseña debe tener entre 12 y 256 caracteres.")
    if not locality or len(locality) > 100 or not station_id or len(station_id) > 80:
        raise ServiceError(400, "Selecciona una localidad y una estación favorita.")
    if payload.healthProfile not in ALLOWED_HEALTH_PROFILES:
        raise ServiceError(400, "Selecciona un perfil de salud válido.")
    return {
        "name": name,
        "email": email,
        "locality": locality,
        "favorite_station_id": station_id,
        "health_profile": payload.healthProfile,
        "notifications_enabled": payload.notificationsEnabled,
    }


def _transaction(connection: Connection) -> Transaction:
    if connection.in_transaction():
        return connection.begin_nested()
    return connection.begin()


def _supabase_auth_request(
    endpoint: str,
    payload: dict[str, Any],
    *,
    is_login: bool = False,
    allow_unknown_email: bool = False,
) -> dict[str, Any]:
    if not SUPABASE_AUTH_URL or not SUPABASE_AUTH_KEY:
        raise ServiceError(
            503,
            "Falta configurar SUPABASE_URL y la clave pública de Supabase Auth en el backend.",
        )

    url = f"{SUPABASE_AUTH_URL}/auth/v1/{endpoint}"
    try:
        response = httpx.post(
            url,
            json=payload,
            headers={"apikey": SUPABASE_AUTH_KEY},
            timeout=10,
        )
    except httpx.TimeoutException as error:
        raise ServiceError(503, "Supabase Auth no respondió a tiempo.") from error
    except httpx.RequestError as error:
        raise ServiceError(503, "No se pudo conectar con Supabase Auth.") from error

    if response.status_code in {400, 401, 422}:
        try:
            body = response.json()
        except ValueError:
            body = {}
        provider_error = ""
        if isinstance(body, Mapping):
            provider_error = " ".join(
                str(body.get(key, ""))
                for key in ("code", "error", "error_description", "message", "msg")
            ).lower()
        if is_login:
            if "email not confirmed" in provider_error:
                raise ServiceError(
                    403,
                    "Confirma tu correo desde el mensaje de Supabase antes de iniciar sesión.",
                )
            if "banned" in provider_error:
                raise ServiceError(403, "La cuenta está bloqueada.")
            raise ServiceError(401, "Correo o contraseña incorrectos.")
        if allow_unknown_email and (
            "user not found" in provider_error
            or "email not found" in provider_error
        ):
            return {}
        if "already registered" in provider_error or "already exists" in provider_error:
            raise ServiceError(409, "Ya existe una cuenta con ese correo.")
        raise ServiceError(
            400,
            "Supabase Auth rechazó los datos. Revisa el correo y los requisitos de contraseña.",
        )
    if response.status_code == 403:
        raise ServiceError(
            403,
            "Supabase Auth no permitió la solicitud. Revisa la confirmación del correo.",
        )
    if response.status_code == 429:
        raise ServiceError(
            429,
            "Supabase Auth recibió demasiadas solicitudes. Espera antes de volver a intentarlo.",
        )
    if response.status_code >= 500:
        raise ServiceError(503, "Supabase Auth no está disponible temporalmente.")
    if not response.is_success:
        raise ServiceError(503, "Supabase Auth devolvió una respuesta inesperada.")

    try:
        body = response.json()
    except ValueError as error:
        raise ServiceError(503, "Supabase Auth devolvió una respuesta no válida.") from error
    if not isinstance(body, Mapping):
        raise ServiceError(503, "Supabase Auth devolvió una respuesta no válida.")
    return dict(body)


def request_password_recovery(
    connection: Connection, email: str, redirect_origin: str
) -> None:
    normalized_email = email.strip().lower()
    if not re.fullmatch(EMAIL_PATTERN, normalized_email) or len(normalized_email) > 254:
        raise ServiceError(400, "Ingresa un correo electrónico válido.")
    redirect_to = f"{redirect_origin.rstrip('/')}/"
    endpoint = f"recover?{urlencode({'redirect_to': redirect_to})}"
    legacy_row = users.find_by_email(connection, normalized_email)
    legacy_signup = None
    if legacy_row and legacy_row["password_scheme"] != "supabase":
        legacy_signup = _signup_legacy_user(
            legacy_row, secrets.token_urlsafe(32)
        )

    _supabase_auth_request(
        endpoint,
        {"email": normalized_email},
        allow_unknown_email=True,
    )
    if legacy_row and legacy_signup:
        _, user_id, auth_email, metadata = legacy_signup
        with _transaction(connection):
            _ensure_auth_profile(
                connection,
                user_id=user_id,
                email=auth_email,
                metadata=metadata,
                fields=_legacy_profile_fields(legacy_row),
                role=legacy_row["role"],
            )


def resend_signup_confirmation(email: str, redirect_origin: str) -> None:
    normalized_email = email.strip().lower()
    if not re.fullmatch(EMAIL_PATTERN, normalized_email) or len(normalized_email) > 254:
        raise ServiceError(400, "Ingresa un correo electrónico válido.")
    redirect_to = f"{redirect_origin.rstrip('/')}/"
    endpoint = f"resend?{urlencode({'redirect_to': redirect_to})}"
    _supabase_auth_request(
        endpoint,
        {"type": "signup", "email": normalized_email},
        allow_unknown_email=True,
    )


def reset_password(access_token: str, password: str) -> None:
    if not access_token.strip() or len(access_token) > 4096:
        raise ServiceError(400, "El enlace para restablecer la contraseña no es válido.")
    if not 12 <= len(password) <= 256:
        raise ServiceError(400, "La contraseña debe tener entre 12 y 256 caracteres.")
    if not SUPABASE_AUTH_URL or not SUPABASE_AUTH_KEY:
        raise ServiceError(
            503,
            "Falta configurar SUPABASE_URL y la clave pública de Supabase Auth en el backend.",
        )

    try:
        response = httpx.put(
            f"{SUPABASE_AUTH_URL}/auth/v1/user",
            json={"password": password},
            headers={
                "apikey": SUPABASE_AUTH_KEY,
                "Authorization": f"Bearer {access_token}",
            },
            timeout=10,
        )
    except httpx.TimeoutException as error:
        raise ServiceError(503, "Supabase Auth no respondió a tiempo.") from error
    except httpx.RequestError as error:
        raise ServiceError(503, "No se pudo conectar con Supabase Auth.") from error

    if response.status_code in {401, 403}:
        raise ServiceError(400, "El enlace para restablecer la contraseña no es válido o venció.")
    if response.status_code in {400, 422}:
        raise ServiceError(400, "La contraseña no cumple los requisitos de Supabase Auth.")
    if response.status_code == 429:
        raise ServiceError(
            429,
            "Supabase Auth recibió demasiadas solicitudes. Espera antes de volver a intentarlo.",
        )
    if response.status_code >= 500:
        raise ServiceError(503, "Supabase Auth no está disponible temporalmente.")
    if not response.is_success:
        raise ServiceError(503, "Supabase Auth devolvió una respuesta inesperada.")


def _auth_identity(
    response: Mapping[str, Any], requested_email: str
) -> tuple[str, str, Mapping[str, Any]]:
    auth_user = response.get("user", response)
    if not isinstance(auth_user, Mapping):
        raise ServiceError(503, "Supabase Auth no devolvió una identidad válida.")
    identities = auth_user.get("identities")
    if not response.get("access_token") and isinstance(identities, list) and not identities:
        raise ServiceError(409, "Ya existe una cuenta con ese correo.")
    user_id = auth_user.get("id")
    email = auth_user.get("email")
    if not isinstance(user_id, str) or not user_id:
        raise ServiceError(503, "Supabase Auth no devolvió una identidad válida.")
    if (
        not isinstance(email, str)
        or email.strip().lower() != requested_email
        or not re.fullmatch(EMAIL_PATTERN, email.strip().lower())
    ):
        raise ServiceError(503, "La identidad de Supabase Auth no coincide con el correo.")
    metadata = auth_user.get("user_metadata")
    return user_id, email.strip().lower(), metadata if isinstance(metadata, Mapping) else {}


def _signup_legacy_user(
    row: Mapping[str, Any], password: str
) -> tuple[Mapping[str, Any], str, str, Mapping[str, Any]] | None:
    email = row["email"].strip().lower()
    try:
        response = _supabase_auth_request(
            "signup",
            {
                "email": email,
                "password": password,
                "data": _legacy_profile_fields(row),
            },
        )
    except ServiceError as error:
        if error.status_code == 409:
            return None
        raise
    user_id, auth_email, metadata = _auth_identity(response, email)
    return response, user_id, auth_email, metadata


def _legacy_profile_fields(row: Mapping[str, Any]) -> dict[str, Any]:
    return {
        "name": row["name"],
        "locality": row["locality"],
        "favorite_station_id": row["favorite_station_id"],
        "health_profile": row["health_profile"],
        "notifications_enabled": row["notifications_enabled"],
    }


def _ensure_auth_profile(
    connection: Connection,
    *,
    user_id: str,
    email: str,
    metadata: Mapping[str, Any],
    fields: Mapping[str, Any] | None = None,
    role: str = "citizen",
    promote_to_admin: bool = False,
) -> Mapping[str, Any]:
    row = users.find_by_id(connection, user_id)
    if row and row["email"].lower() != email:
        raise ServiceError(
            409,
            "La identidad de Supabase Auth está vinculada a otro correo de AIREA.",
        )
    if not row:
        row = users.find_by_email(connection, email)

    if row:
        profile_id = row["id"]
        users.mark_supabase_auth(connection, profile_id)
        if email.lower() == SUPERADMIN_EMAIL:
            users.update_role(connection, profile_id, "superadmin")
        elif promote_to_admin:
            users.update_role(connection, profile_id, "admin")
    else:
        raw_name = (fields or {}).get("name") or metadata.get("name") or metadata.get("full_name")
        name = raw_name.strip() if isinstance(raw_name, str) else ""
        if not 2 <= len(name) <= 100:
            name = email.partition("@")[0][:100] or "Usuario"
        locality = (fields or {}).get("locality", "Kennedy")
        favorite_station_id = (fields or {}).get(
            "favorite_station_id",
            metadata.get("favorite_station_id", "RMCAB-BOG-16"),
        )
        health_profile = (fields or {}).get(
            "health_profile", metadata.get("health_profile", "general")
        )
        notifications_enabled = (fields or {}).get(
            "notifications_enabled", metadata.get("notifications_enabled", True)
        )
        if (
            not isinstance(health_profile, str)
            or health_profile not in ALLOWED_HEALTH_PROFILES
        ):
            health_profile = "general"
        if not isinstance(locality, str) or not locality.strip() or len(locality) > 100:
            locality = "Kennedy"
        if (
            not isinstance(favorite_station_id, str)
            or not favorite_station_id.strip()
            or len(favorite_station_id) > 80
        ):
            favorite_station_id = "RMCAB-BOG-16"
        if not isinstance(notifications_enabled, bool):
            notifications_enabled = True
        profile_id = users.create_user(
            connection,
            user_id=user_id,
            name=name,
            email=email,
            password_salt="",
            password_hash="",
            password_scheme="supabase",
            locality=locality.strip(),
            favorite_station_id=favorite_station_id.strip(),
            health_profile=health_profile,
            notifications_enabled=notifications_enabled,
            role="superadmin" if email.lower() == SUPERADMIN_EMAIL else role,
        )
    row = users.find_by_id(connection, profile_id)
    if not row:
        raise RuntimeError("No se pudo cargar el perfil local de Supabase Auth.")
    return row


def _create_local_session(connection: Connection, row: Mapping[str, Any]) -> str:
    token = create_access_token(row["id"], row["role"])
    sessions.create_session(connection, hash_token(token), row["id"])
    return token


def register(
    connection: Connection, payload: RegisterRequest, redirect_origin: str
) -> tuple[dict[str, str | bool], str | None, str | None]:
    fields = _normalize_registration(payload)
    invite_code = (payload.inviteCode or "").strip()
    if len(invite_code) > 128:
        raise ServiceError(403, "La invitación no es válida para este correo o ya venció.")
    invite_hash = hash_token(invite_code) if invite_code else None

    try:
        with _transaction(connection):
            invite = (
                invitations.find_valid_invite(connection, invite_hash)
                if invite_hash
                else None
            )
            if invite_hash and (
                not invite or invite["email"].lower() != fields["email"]
            ):
                raise ServiceError(
                    403, "La invitación no es válida para este correo o ya venció."
                )
            if users.find_by_email(connection, fields["email"]):
                raise ServiceError(409, "Ya existe una cuenta con ese correo.")
            redirect_to = f"{redirect_origin.rstrip('/')}/"
            signup_endpoint = f"signup?{urlencode({'redirect_to': redirect_to})}"
            response = _supabase_auth_request(
                signup_endpoint,
                {
                    "email": fields["email"],
                    "password": payload.password,
                    "data": {
                        "name": fields["name"],
                        "locality": fields["locality"],
                        "favorite_station_id": fields["favorite_station_id"],
                        "health_profile": fields["health_profile"],
                        "notifications_enabled": fields["notifications_enabled"],
                    },
                },
            )
            user_id, email, metadata = _auth_identity(response, fields["email"])
            row = _ensure_auth_profile(
                connection,
                user_id=user_id,
                email=email,
                metadata=metadata,
                fields=fields,
                role="admin" if invite else "citizen",
            )
            if invite_hash:
                invitations.delete_invite(connection, invite_hash)
            token = (
                _create_local_session(connection, row)
                if response.get("access_token")
                else None
            )
    except IntegrityError as error:
        if _is_duplicate_email_error(error):
            raise ServiceError(409, "Ya existe una cuenta con ese correo.") from error
        raise

    message = (
        None
        if token
        else "Cuenta creada. Confirma tu correo desde el mensaje de Supabase antes de iniciar sesión."
    )
    return serialize_user(row), token, message


def bootstrap_admin(
    connection: Connection, payload: BootstrapAdminRequest
) -> tuple[dict[str, str | bool], str | None, str | None]:
    if not ADMIN_SETUP_TOKEN:
        raise ServiceError(
            404, "La configuración inicial de administración no está habilitada."
        )
    if not constant_time_equal(payload.setupToken, ADMIN_SETUP_TOKEN):
        raise ServiceError(403, "No se pudo verificar el código de configuración.")

    fields = _normalize_registration(payload)
    try:
        with _transaction(connection):
            if users.has_admin(connection):
                raise ServiceError(
                    409, "El administrador inicial ya fue configurado."
                )
            try:
                response = _supabase_auth_request(
                    "signup",
                    {
                        "email": fields["email"],
                        "password": payload.password,
                        "data": {
                            "name": fields["name"],
                            "locality": fields["locality"],
                            "favorite_station_id": fields["favorite_station_id"],
                            "health_profile": fields["health_profile"],
                            "notifications_enabled": fields["notifications_enabled"],
                        },
                    },
                )
            except ServiceError as error:
                if error.status_code != 409:
                    raise
                response = _supabase_auth_request(
                    "token?grant_type=password",
                    {"email": fields["email"], "password": payload.password},
                    is_login=True,
                )
            user_id, email, metadata = _auth_identity(response, fields["email"])
            row = _ensure_auth_profile(
                connection,
                user_id=user_id,
                email=email,
                metadata=metadata,
                fields=fields,
                role="admin",
                promote_to_admin=True,
            )
            token = (
                _create_local_session(connection, row)
                if response.get("access_token")
                else None
            )
    except IntegrityError as error:
        if _is_duplicate_email_error(error):
            raise ServiceError(409, "Ya existe una cuenta con ese correo.") from error
        raise
    message = (
        None
        if token
        else "Administrador creado. Confirma el correo desde el mensaje de Supabase antes de iniciar sesión."
    )
    return serialize_user(row), token, message


def login(
    connection: Connection, email: str, password: str
) -> tuple[dict[str, str | bool], str]:
    normalized_email = email.strip().lower()
    if not re.fullmatch(EMAIL_PATTERN, normalized_email) or len(password) > 256:
        raise ServiceError(400, "Correo o contraseña incorrectos.")
    legacy_row = users.find_by_email(connection, normalized_email)
    if (
        legacy_row
        and legacy_row["password_scheme"] != "supabase"
        and verify_password(
            password,
            legacy_row["password_scheme"],
            legacy_row["password_salt"],
            legacy_row["password_hash"],
        )
    ):
        legacy_signup = _signup_legacy_user(legacy_row, password)
        if legacy_signup:
            response, user_id, auth_email, metadata = legacy_signup
            if not response.get("access_token"):
                raise ServiceError(
                    403,
                    "Cuenta vinculada. Confirma tu correo desde Supabase y solicita restablecer la contraseña.",
                )
            with _transaction(connection):
                row = _ensure_auth_profile(
                    connection,
                    user_id=user_id,
                    email=auth_email,
                    metadata=metadata,
                    fields=_legacy_profile_fields(legacy_row),
                    role=legacy_row["role"],
                )
                token = _create_local_session(connection, row)
            return serialize_user(row), token

    response = _supabase_auth_request(
        "token?grant_type=password",
        {"email": normalized_email, "password": password},
        is_login=True,
    )
    user_id, auth_email, metadata = _auth_identity(response, normalized_email)
    with _transaction(connection):
        row = _ensure_auth_profile(
            connection,
            user_id=user_id,
            email=auth_email,
            metadata=metadata,
        )
        token = _create_local_session(connection, row)
    return serialize_user(row), token


def restore_session(
    connection: Connection, token: str | None
) -> dict[str, str | bool] | None:
    if not token:
        return None
    try:
        claims = decode_access_token(token)
    except ValueError:
        return None
    row = users.find_by_session_token(
        connection, hash_token(token), int(time.time() * 1000)
    )
    if not row or row["id"] != claims["sub"] or row["role"] != claims["role"]:
        return None
    return serialize_user(row) if row else None


def update_profile(
    connection: Connection, user_id: str, payload: ProfileUpdateRequest
) -> dict[str, str | bool]:
    locality = payload.locality.strip()
    station_id = payload.favoriteStationId.strip()
    if (
        not locality
        or len(locality) > 100
        or not station_id
        or len(station_id) > 80
        or payload.healthProfile not in ALLOWED_HEALTH_PROFILES
    ):
        raise ServiceError(400, "Revisa los datos del perfil.")
    with _transaction(connection):
        users.update_profile(
            connection,
            user_id=user_id,
            locality=locality,
            favorite_station_id=station_id,
            health_profile=payload.healthProfile,
            notifications_enabled=payload.notificationsEnabled,
        )
        row = users.find_by_id(connection, user_id)
    return serialize_user(row)


def logout(connection: Connection, token: str | None) -> None:
    if token:
        with _transaction(connection):
            sessions.delete_session(connection, hash_token(token))


def create_admin_invite(connection: Connection, email: str) -> dict[str, str | int]:
    normalized_email = email.strip().lower()
    if not re.fullmatch(EMAIL_PATTERN, normalized_email) or len(normalized_email) > 254:
        raise ServiceError(400, "Escribe un correo electrónico válido.")
    if invitations.email_has_account(connection, normalized_email):
        raise ServiceError(409, "Ya existe una cuenta con ese correo.")
    invite_code = new_admin_invite_token()
    expires_at = int((time.time() + 7 * 24 * 60 * 60) * 1000)
    with _transaction(connection):
        invitations.create_invite(
            connection, hash_token(invite_code), normalized_email, expires_at
        )
    return {
        "inviteCode": invite_code,
        "email": normalized_email,
        "expiresAt": expires_at,
    }


def _is_duplicate_email_error(error: IntegrityError) -> bool:
    original = error.orig
    constraint_name = getattr(getattr(original, "diag", None), "constraint_name", "")
    return (
        constraint_name == "users_email_key"
        or "users.email" in str(original).lower()
        or "users_email_key" in str(original).lower()
    )
