# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

from collections.abc import Mapping
from typing import Any

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.engine import Connection

from backend.airea_api.api.dependencies import (
    clear_session_cookie,
    get_current_user,
    get_database,
    set_session_cookie,
    verify_same_origin,
)
from backend.airea_api.core.config import SESSION_COOKIE
from backend.airea_api.core.rate_limit import rate_limit
from backend.airea_api.schemas.auth import (
    BootstrapAdminRequest,
    ConfirmationResendRequest,
    LoginRequest,
    PasswordRecoveryRequest,
    PasswordResetRequest,
    ProfileUpdateRequest,
    RegisterRequest,
)
from backend.airea_api.services import auth_service


router = APIRouter(prefix="/api/auth", tags=["authentication"])
standalone_auth_router = APIRouter(tags=["authentication"])
auth_rate_limit = Depends(rate_limit(8, 15 * 60))
login_rate_limit = Depends(
    rate_limit(
        8,
        15 * 60,
        scope="login",
        detail=(
            "Se alcanzó el límite de intentos de inicio de sesión. "
            "Espera unos minutos antes de volver a intentarlo."
        ),
    )
)
password_recovery_rate_limit = Depends(
    rate_limit(
        3,
        60 * 60,
        scope="password-recovery",
        detail="Espera antes de solicitar otro correo para restablecer la contraseña.",
    )
)
confirmation_resend_rate_limit = Depends(
    rate_limit(
        3,
        60 * 60,
        scope="confirmation-resend",
        detail="Espera antes de solicitar otro correo de confirmación.",
    )
)
password_reset_rate_limit = Depends(
    rate_limit(
        5,
        15 * 60,
        scope="password-reset",
        detail="Espera antes de volver a intentar restablecer la contraseña.",
    )
)


@router.get("/me")
def get_current_session(
    request: Request,
    connection: Connection = Depends(get_database),
) -> dict:
    user = auth_service.restore_session(
        connection, request.cookies.get(SESSION_COOKIE)
    )
    return {"user": user}


@router.post(
    "/register",
    status_code=201,
    dependencies=[auth_rate_limit, Depends(verify_same_origin)],
)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    connection: Connection = Depends(get_database),
) -> dict:
    user, token, message = auth_service.register(
        connection, payload, request.headers["origin"]
    )
    if token:
        set_session_cookie(response, token)
    return {"user": user, "sessionCreated": bool(token), "message": message}


@router.post(
    "/bootstrap-admin",
    status_code=201,
    dependencies=[auth_rate_limit, Depends(verify_same_origin)],
)
def bootstrap_admin(
    payload: BootstrapAdminRequest,
    response: Response,
    connection: Connection = Depends(get_database),
) -> dict:
    user, token, message = auth_service.bootstrap_admin(connection, payload)
    if token:
        set_session_cookie(response, token)
    return {"user": user, "sessionCreated": bool(token), "message": message}


@router.post(
    "/login",
    dependencies=[login_rate_limit, Depends(verify_same_origin)],
)
@standalone_auth_router.post(
    "/login",
    dependencies=[login_rate_limit, Depends(verify_same_origin)],
)
def login(
    payload: LoginRequest,
    response: Response,
    connection: Connection = Depends(get_database),
) -> dict:
    user, token = auth_service.login(connection, payload.email, payload.password)
    set_session_cookie(response, token)
    return {"user": user, "sessionCreated": True}


@router.post(
    "/recover",
    dependencies=[password_recovery_rate_limit, Depends(verify_same_origin)],
)
def request_password_recovery(
    payload: PasswordRecoveryRequest,
    request: Request,
    connection: Connection = Depends(get_database),
) -> dict:
    auth_service.request_password_recovery(
        connection,
        payload.email,
        request.headers["origin"],
    )
    return {"ok": True}


@router.post(
    "/resend-confirmation",
    dependencies=[
        confirmation_resend_rate_limit,
        Depends(verify_same_origin),
    ],
)
def resend_confirmation(
    payload: ConfirmationResendRequest,
    request: Request,
) -> dict:
    auth_service.resend_signup_confirmation(
        payload.email, request.headers["origin"]
    )
    return {"ok": True}


@router.post(
    "/reset-password",
    dependencies=[password_reset_rate_limit, Depends(verify_same_origin)],
)
def reset_password(payload: PasswordResetRequest) -> dict:
    auth_service.reset_password(payload.accessToken, payload.password)
    return {"ok": True}


@router.post("/logout", dependencies=[Depends(verify_same_origin)])
def logout(
    request: Request,
    response: Response,
    connection: Connection = Depends(get_database),
) -> dict:
    auth_service.logout(connection, request.cookies.get(SESSION_COOKIE))
    clear_session_cookie(response)
    return {"ok": True}


@router.patch(
    "/profile",
    dependencies=[Depends(verify_same_origin)],
)
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: Mapping[str, Any] = Depends(get_current_user),
    connection: Connection = Depends(get_database),
) -> dict:
    return {
        "user": auth_service.update_profile(
            connection, current_user["id"], payload
        )
    }
