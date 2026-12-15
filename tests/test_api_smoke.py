# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import os
import importlib.util
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

import httpx
from alembic.migration import MigrationContext
from alembic.operations import Operations


_test_directory = tempfile.TemporaryDirectory(prefix="airea-api-tests-")
test_database_path = Path(_test_directory.name) / "test.sqlite"
os.environ["AIREA_TEST_MODE"] = "1"
os.environ["AIREA_TEST_DATABASE_URL"] = f"sqlite:///{test_database_path.as_posix()}"
os.environ["AIREA_ADMIN_SETUP_TOKEN"] = "test-admin-setup-token"
os.environ["AIREA_PUBLIC_ORIGIN"] = "https://testserver"
os.environ["AIREA_PUBLIC_ORIGINS"] = "https://testserver"
os.environ["AIREA_JWT_SECRET"] = "test-secret-with-at-least-32-bytes-long"
os.environ["AIREA_API_DOCS_ENABLED"] = "true"
os.environ["NODE_ENV"] = "production"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError

from backend.airea_api.main import app
from backend.airea_api.core.security import (
    hash_scrypt_password,
    verify_password,
)
from backend.airea_api.services import auth_service
from backend.airea_api.services.errors import ServiceError
import bcrypt
import jwt


class ApiSmokeTests(unittest.TestCase):
    def test_superadmin_migration_restricts_role_to_designated_email(self):
        migration_path = (
            Path(__file__).parents[1]
            / "backend"
            / "airea_api"
            / "db"
            / "migrations"
            / "versions"
            / "20261214_01_unique_superadmin.py"
        )
        spec = importlib.util.spec_from_file_location(
            "unique_superadmin_migration", migration_path
        )
        self.assertIsNotNone(spec)
        self.assertIsNotNone(spec.loader)
        migration = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(migration)

        engine = create_engine("sqlite://")
        try:
            with engine.begin() as connection:
                connection.exec_driver_sql(
                    "CREATE TABLE users (email TEXT, role TEXT, role_id TEXT)"
                )
                connection.exec_driver_sql(
                    """
                    INSERT INTO users (email, role, role_id) VALUES
                    ('other-admin@example.com', 'superadmin', 'superadmin'),
                    ('stale-admin@example.com', 'citizen', 'superadmin'),
                    ('duartecarrascal42@gmail.com', 'admin', 'admin')
                    """
                )
                migration_context = MigrationContext.configure(connection)
                with Operations.context(migration_context):
                    migration.upgrade()
                roles = connection.execute(
                    text("SELECT email, role, role_id FROM users")
                ).mappings().all()
        finally:
            engine.dispose()

        role_by_email = {row["email"]: (row["role"], row["role_id"]) for row in roles}
        self.assertEqual(role_by_email["other-admin@example.com"], ("admin", "admin"))
        self.assertEqual(role_by_email["stale-admin@example.com"], ("admin", "admin"))
        self.assertEqual(
            role_by_email["duartecarrascal42@gmail.com"],
            ("superadmin", "superadmin"),
        )

    @staticmethod
    def _mock_supabase_auth(url, *, json, **_kwargs):
        email = json["email"]
        user = {
            "id": uuid.uuid5(uuid.NAMESPACE_URL, email).hex,
            "email": email,
            "user_metadata": json.get("data", {}),
        }
        access_token = "" if email == "pending@example.com" else "test-supabase-token"
        return httpx.Response(
            200,
            json={"access_token": access_token, "user": user},
            request=httpx.Request("POST", url),
        )

    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_KEY", "test-anon-key")
    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_URL", "https://auth.example.test")
    @patch("backend.airea_api.services.auth_service.httpx.post")
    def test_authentication_lifecycle_and_deployment_routes(self, supabase_post):
        supabase_post.side_effect = self._mock_supabase_auth
        with TestClient(app, base_url="https://testserver") as client:
            self.assertEqual(client.get("/").status_code, 200)
            self.assertEqual(client.get("/inicio").status_code, 200)
            self.assertEqual(client.get("/docs").status_code, 200)
            self.assertEqual(client.get("/openapi.json").status_code, 200)
            self.assertEqual(client.get("/api/health").json(), {"status": "ok"})
            self.assertEqual(client.get("/api").status_code, 404)
            self.assertEqual(client.get("/api/auth/me").json(), {"user": None})
            self.assertEqual(client.get("/api/admin/dashboard").status_code, 401)

            origin = {"Origin": "https://testserver"}
            admin = client.post(
                "/api/auth/bootstrap-admin",
                headers=origin,
                json={
                    "name": "Admin Example",
                    "email": "admin@example.com",
                    "password": "A-secure-test-password",
                    "locality": "Kennedy",
                    "favoriteStationId": "RMCAB-BOG-16",
                    "healthProfile": "general",
                    "notificationsEnabled": True,
                    "setupToken": "test-admin-setup-token",
                },
            )
            self.assertEqual(admin.status_code, 201, admin.text)
            self.assertEqual(admin.json()["user"]["role"], "admin")
            self.assertIn("secure", admin.headers["set-cookie"].lower())
            with app.state.database_engine.begin() as connection:
                password_row = connection.execute(
                    text("""
                        SELECT password_hash, password_scheme
                        FROM users WHERE email = 'admin@example.com'
                    """)
                ).mappings().one()
                role_row = connection.execute(
                    text("""
                        SELECT roles.name FROM users
                        JOIN roles ON roles.id = users.role_id
                        WHERE users.email = 'admin@example.com'
                    """)
                ).one()
            self.assertEqual(password_row["password_scheme"], "supabase")
            self.assertEqual(password_row["password_hash"], "")
            self.assertEqual(role_row[0], "admin")

            legacy_salt, legacy_hash = hash_scrypt_password(
                "A-secure-test-password"
            )
            self.assertTrue(
                verify_password(
                    "A-secure-test-password", "scrypt", legacy_salt, legacy_hash
                )
            )
            raw_bcrypt_hash = bcrypt.hashpw(
                b"A-secure-test-password", bcrypt.gensalt()
            ).decode("ascii")
            self.assertTrue(
                verify_password(
                    "A-secure-test-password", "bcrypt", "", raw_bcrypt_hash
                )
            )
            self.assertFalse(
                verify_password("A" * 73, "bcrypt", "", raw_bcrypt_hash)
            )
            claims = jwt.decode(
                client.cookies.get("airea_session"),
                "test-secret-with-at-least-32-bytes-long",
                algorithms=["HS256"],
            )
            self.assertEqual(claims["role"], "admin")
            tampered_token = client.cookies.get("airea_session") + "invalid"
            client.cookies.clear()
            client.cookies.set(
                "airea_session", tampered_token, domain="testserver", path="/"
            )
            self.assertEqual(client.get("/api/admin/dashboard").status_code, 401)
            client.cookies.clear()
            admin_login = client.post(
                "/login",
                headers=origin,
                json={
                    "email": "admin@example.com",
                    "password": "A-secure-test-password",
                },
            )
            self.assertEqual(admin_login.status_code, 200, admin_login.text)

            dashboard = client.get("/api/admin/dashboard")
            self.assertEqual(dashboard.status_code, 200, dashboard.text)
            self.assertEqual(len(dashboard.json()["users"]), 1)
            self.assertNotIn("password_hash", dashboard.text)
            public_config = client.get("/api/site/config")
            self.assertEqual(public_config.status_code, 200, public_config.text)
            self.assertEqual(
                public_config.json()["thresholds"],
                {"moderate": 50, "sensitive": 100, "high": 150},
            )

            notice = client.post(
                "/api/admin/notices",
                headers=origin,
                json={
                    "title": "Aviso de prueba",
                    "body": "Mensaje informativo para pruebas.",
                    "severity": "info",
                    "published": True,
                },
            )
            self.assertEqual(notice.status_code, 201, notice.text)
            notice_id = notice.json()["notice"]["id"]
            self.assertEqual(
                client.get("/api/site/notices").json()[0]["id"], notice_id
            )

            station = client.put(
                "/api/admin/stations/RMCAB-BOG-16",
                headers=origin,
                json={"name": "Carvajal editada", "zone": "Kennedy", "active": True},
            )
            self.assertEqual(station.status_code, 403, station.text)

            thresholds = client.put(
                "/api/admin/thresholds",
                headers=origin,
                json={"moderate": 55, "sensitive": 110, "high": 170},
            )
            self.assertEqual(thresholds.status_code, 403, thresholds.text)
            invalid_thresholds = client.put(
                "/api/admin/thresholds",
                headers=origin,
                json={"moderate": 110, "sensitive": 100, "high": 170},
            )
            self.assertEqual(invalid_thresholds.status_code, 403)

            invite = client.post(
                "/api/admin/invites",
                headers=origin,
                json={"email": "member@example.com"},
            )
            self.assertEqual(invite.status_code, 201, invite.text)
            invite_code = invite.json()["inviteCode"]
            self.assertNotIn(invite_code, client.get("/api/admin/dashboard").text)
            self.assertEqual(
                client.get("/api/admin/invites").json()[0]["email"],
                "member@example.com",
            )
            invite_to_revoke = client.post(
                "/api/admin/invites",
                headers=origin,
                json={"email": "revoke@example.com"},
            )
            self.assertEqual(invite_to_revoke.status_code, 201)
            revoked = client.request(
                "DELETE",
                "/api/admin/invites?email=revoke%40example.com",
                headers=origin,
                json={},
            )
            self.assertEqual(revoked.status_code, 200, revoked.text)
            self.assertNotIn(
                "revoke@example.com",
                [item["email"] for item in client.get("/api/admin/invites").json()],
            )
            client.post("/api/auth/logout", headers=origin, json={})

            member = client.post(
                "/api/auth/register",
                headers=origin,
                json={
                    "name": "Member Example",
                    "email": "member@example.com",
                    "password": "Another-secure-password",
                    "locality": "Suba",
                    "favoriteStationId": "RMCAB-BOG-08",
                    "healthProfile": "cyclist",
                    "notificationsEnabled": False,
                    "inviteCode": invite_code,
                },
            )
            self.assertEqual(member.status_code, 201, member.text)
            self.assertEqual(member.json()["user"]["role"], "admin")

            profile = client.patch(
                "/api/auth/profile",
                headers=origin,
                json={
                    "locality": "Usaquén",
                    "favoriteStationId": "RMCAB-BOG-03",
                    "healthProfile": "respiratory",
                    "notificationsEnabled": True,
                },
            )
            self.assertEqual(profile.status_code, 200, profile.text)
            client.post("/api/auth/logout", headers=origin, json={})

            login = client.post(
                "/api/auth/login",
                headers=origin,
                json={
                    "email": "member@example.com",
                    "password": "Another-secure-password",
                },
            )
            self.assertEqual(login.status_code, 200, login.text)
            self.assertEqual(login.json()["user"]["locality"], "Usaquén")
            citizen = client.post(
                "/api/auth/register",
                headers=origin,
                json={
                    "name": "Citizen Example",
                    "email": "citizen@example.com",
                    "password": "Another-citizen-password",
                    "locality": "Suba",
                    "favoriteStationId": "RMCAB-BOG-08",
                    "healthProfile": "general",
                    "notificationsEnabled": True,
                },
            )
            self.assertEqual(citizen.status_code, 201, citizen.text)
            citizen_id = citizen.json()["user"]["id"]
            self.assertEqual(citizen.json()["user"]["role"], "citizen")
            self.assertEqual(client.get("/api/admin/dashboard").status_code, 403)
            self.assertEqual(
                client.post(
                    "/api/admin/invites",
                    headers=origin,
                    json={"email": "blocked@example.com"},
                ).status_code,
                403,
            )
            client.post("/api/auth/logout", headers=origin, json={})
            admin_login = client.post(
                "/api/auth/login",
                headers=origin,
                json={
                    "email": "member@example.com",
                    "password": "Another-secure-password",
                },
            )
            self.assertEqual(admin_login.status_code, 200, admin_login.text)
            self.assertEqual(
                client.patch(
                    "/api/admin/users/" + admin_login.json()["user"]["id"],
                    headers=origin,
                    json={
                        "name": "Member Example",
                        "locality": "Usaquén",
                        "favoriteStationId": "RMCAB-BOG-03",
                        "healthProfile": "respiratory",
                        "notificationsEnabled": True,
                        "role": "citizen",
                    },
                ).status_code,
                409,
            )
            unauthorized_superadmin = client.patch(
                f"/api/admin/users/{citizen_id}",
                headers=origin,
                json={
                    "name": "Citizen Example",
                    "locality": "Suba",
                    "favoriteStationId": "RMCAB-BOG-08",
                    "healthProfile": "general",
                    "notificationsEnabled": True,
                    "role": "superadmin",
                },
            )
            self.assertEqual(unauthorized_superadmin.status_code, 403)
            updated_citizen = client.patch(
                f"/api/admin/users/{citizen_id}",
                headers=origin,
                json={
                    "name": "Citizen Admin",
                    "locality": "Suba",
                    "favoriteStationId": "RMCAB-BOG-08",
                    "healthProfile": "general",
                    "notificationsEnabled": True,
                    "role": "admin",
                },
            )
            self.assertEqual(updated_citizen.status_code, 200, updated_citizen.text)
            self.assertEqual(updated_citizen.json()["user"]["role"], "admin")
            deleted_notice = client.request(
                "DELETE",
                f"/api/admin/notices/{notice_id}",
                headers=origin,
                json={},
            )
            self.assertEqual(deleted_notice.status_code, 200, deleted_notice.text)
            self.assertEqual(client.get("/api/site/notices").json(), [])
            superadmin_signup = client.post(
                "/api/auth/register",
                headers=origin,
                json={
                    "name": "Designated Superadmin",
                    "email": "duartecarrascal42@gmail.com",
                    "password": "Another-superadmin-password",
                    "locality": "Kennedy",
                    "favoriteStationId": "RMCAB-BOG-16",
                    "healthProfile": "general",
                    "notificationsEnabled": True,
                },
            )
            self.assertEqual(superadmin_signup.status_code, 201, superadmin_signup.text)
            superadmin_id = superadmin_signup.json()["user"]["id"]
            self.assertEqual(superadmin_signup.json()["user"]["role"], "superadmin")
            client.post("/api/auth/logout", headers=origin, json={})
            with app.state.database_engine.begin() as connection:
                connection.execute(
                    text("""
                        UPDATE users
                        SET role = 'citizen', role_id = 'citizen'
                        WHERE id = :user_id
                    """),
                    {"user_id": superadmin_id},
                )
            superadmin_relogin = client.post(
                "/api/auth/login",
                headers=origin,
                json={
                    "email": "duartecarrascal42@gmail.com",
                    "password": "Another-superadmin-password",
                },
            )
            self.assertEqual(
                superadmin_relogin.status_code, 200, superadmin_relogin.text
            )
            self.assertEqual(superadmin_relogin.json()["user"]["role"], "superadmin")
            self.assertEqual(client.get("/api/admin/dashboard").status_code, 200)
            self.assertEqual(
                client.put(
                    "/api/admin/stations/RMCAB-BOG-16",
                    headers=origin,
                    json={
                        "name": "Carvajal editada",
                        "zone": "Kennedy",
                        "active": True,
                    },
                ).status_code,
                200,
            )
            self.assertEqual(
                client.put(
                    "/api/admin/thresholds",
                    headers=origin,
                    json={"moderate": 55, "sensitive": 110, "high": 170},
                ).status_code,
                200,
            )
            client.post("/api/auth/logout", headers=origin, json={})
            admin_relogin = client.post(
                "/api/auth/login",
                headers=origin,
                json={
                    "email": "member@example.com",
                    "password": "Another-secure-password",
                },
            )
            self.assertEqual(admin_relogin.status_code, 200, admin_relogin.text)
            protected_profile_edit = client.patch(
                f"/api/admin/users/{superadmin_id}",
                headers=origin,
                json={
                    "name": "Changed by Admin",
                    "locality": "Suba",
                    "favoriteStationId": "RMCAB-BOG-08",
                    "healthProfile": "respiratory",
                    "notificationsEnabled": False,
                    "role": "superadmin",
                },
            )
            self.assertEqual(protected_profile_edit.status_code, 403)
            protected_user = next(
                user for user in client.get("/api/admin/dashboard").json()["users"]
                if user["id"] == superadmin_id
            )
            self.assertEqual(protected_user["name"], "Designated Superadmin")
            protected_role_edit = client.patch(
                f"/api/admin/users/{superadmin_id}",
                headers=origin,
                json={
                    "name": "Designated Superadmin",
                    "locality": "Kennedy",
                    "favoriteStationId": "RMCAB-BOG-16",
                    "healthProfile": "general",
                    "notificationsEnabled": True,
                    "role": "citizen",
                },
            )
            self.assertEqual(protected_role_edit.status_code, 403)
            self.assertEqual(
                client.request(
                    "DELETE",
                    f"/api/admin/users/{superadmin_id}",
                    headers=origin,
                    json={},
                ).status_code,
                409,
            )
            self.assertIn(
                "strict-transport-security", client.get("/").headers
            )
            self.assertEqual(
                client.get(
                    "/api/air-quality",
                    params={"latitude": "999", "longitude": "-74"},
                ).status_code,
                400,
            )
            self.assertEqual(
                client.post(
                    "/api/auth/logout",
                    headers={"Origin": "https://attacker.example"},
                    json={},
                ).status_code,
                403,
            )
            self.assertEqual(
                client.post(
                    "/api/auth/logout",
                    headers={**origin, "Content-Type": "application/json"},
                    content=b" " * 11_000,
                ).status_code,
                413,
            )
            client.cookies.clear()
            pending_signup = client.post(
                "/api/auth/register",
                headers=origin,
                json={
                    "name": "Pending Example",
                    "email": "pending@example.com",
                    "password": "Another-pending-password",
                    "locality": "Suba",
                    "favoriteStationId": "RMCAB-BOG-08",
                    "healthProfile": "general",
                    "notificationsEnabled": True,
                },
            )
            self.assertEqual(pending_signup.status_code, 201, pending_signup.text)
            self.assertFalse(pending_signup.json()["sessionCreated"])
            self.assertIn("Confirma tu correo", pending_signup.json()["message"])
            self.assertNotIn("set-cookie", pending_signup.headers)
            signup_call = supabase_post.call_args
            self.assertIn(
                "redirect_to=https%3A%2F%2Ftestserver%2F",
                signup_call.args[0],
            )
            self.assertEqual(
                signup_call.kwargs["json"]["email"], "pending@example.com"
            )
            missing_route = client.get("/api/not-found")
            self.assertEqual(missing_route.status_code, 404)
            self.assertEqual(
                missing_route.json(), {"error": "Servicio no encontrado."}
            )

    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_KEY", "test-anon-key")
    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_URL", "https://auth.example.test")
    @patch("backend.airea_api.services.auth_service.httpx.post")
    def test_password_recovery_sends_generic_confirmation(self, supabase_post):
        recovery_response = httpx.Response(
            200,
            json={"message": "Recovery email sent."},
            request=httpx.Request("POST", "https://auth.example.test/auth/v1/recover"),
        )
        unknown_email_response = httpx.Response(
            400,
            json={"message": "User not found"},
            request=httpx.Request("POST", "https://auth.example.test/auth/v1/recover"),
        )
        supabase_post.side_effect = [recovery_response, unknown_email_response]

        with TestClient(app, base_url="https://testserver") as client:
            for email in (" USER@example.com ", "unknown@example.com"):
                response = client.post(
                    "/api/auth/recover",
                    headers={"Origin": "https://testserver"},
                    json={"email": email},
                )
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(response.json(), {"ok": True})

        recovery_call = supabase_post.call_args_list[0]
        self.assertIn(
            "redirect_to=https%3A%2F%2Ftestserver%2F",
            recovery_call.args[0],
        )
        self.assertEqual(recovery_call.kwargs["json"], {"email": "user@example.com"})

    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_KEY", "test-anon-key")
    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_URL", "https://auth.example.test")
    @patch("backend.airea_api.services.auth_service.httpx.post")
    def test_confirmation_resend_uses_request_origin_and_hides_account_status(
        self, supabase_post
    ):
        resend_response = httpx.Response(
            200,
            json={"message": "Confirmation email sent."},
            request=httpx.Request("POST", "https://auth.example.test/auth/v1/resend"),
        )
        unknown_email_response = httpx.Response(
            400,
            json={"message": "User not found"},
            request=httpx.Request("POST", "https://auth.example.test/auth/v1/resend"),
        )
        supabase_post.side_effect = [resend_response, unknown_email_response]

        with TestClient(app, base_url="https://testserver") as client:
            for email in (" USER@example.com ", "unknown@example.com"):
                response = client.post(
                    "/api/auth/resend-confirmation",
                    headers={"Origin": "https://testserver"},
                    json={"email": email},
                )
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(response.json(), {"ok": True})

        resend_call = supabase_post.call_args_list[0]
        self.assertIn(
            "redirect_to=https%3A%2F%2Ftestserver%2F",
            resend_call.args[0],
        )
        self.assertEqual(
            resend_call.kwargs["json"],
            {"type": "signup", "email": "user@example.com"},
        )

    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_KEY", "test-anon-key")
    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_URL", "https://auth.example.test")
    @patch("backend.airea_api.services.auth_service.httpx.post")
    def test_legacy_login_links_account_to_supabase_auth(self, supabase_post):
        email = f"legacy-{uuid.uuid4().hex}@example.com"
        password = "Legacy-secure-password"
        salt, password_hash = hash_scrypt_password(password)
        with app.state.database_engine.begin() as connection:
            auth_service.users.create_user(
                connection,
                user_id=f"legacy-{uuid.uuid4().hex}",
                name="Legacy Admin",
                email=email,
                password_salt=salt,
                password_hash=password_hash,
                password_scheme="scrypt",
                locality="Kennedy",
                favorite_station_id="RMCAB-BOG-16",
                health_profile="respiratory",
                notifications_enabled=True,
                role="admin",
            )

        auth_user_id = uuid.uuid4().hex
        url = "https://auth.example.test/auth/v1/signup"
        supabase_post.return_value = httpx.Response(
            200,
            json={
                "access_token": "linked-account-token",
                "user": {
                    "id": auth_user_id,
                    "email": email,
                    "user_metadata": {},
                },
            },
            request=httpx.Request("POST", url),
        )

        with app.state.database_engine.connect() as connection:
            with connection.begin():
                user, token = auth_service.login(connection, email, password)

        self.assertTrue(token)
        self.assertEqual(user["role"], "admin")
        self.assertEqual(supabase_post.call_args.args[0], url)
        with app.state.database_engine.connect() as connection:
            migrated = connection.execute(
                text("""
                    SELECT users.password_hash, users.password_scheme, roles.name AS role
                    FROM users JOIN roles ON roles.id = users.role_id
                    WHERE users.email = :email
                """),
                {"email": email},
            ).mappings().one()
        self.assertEqual(migrated["password_scheme"], "supabase")
        self.assertEqual(migrated["password_hash"], "")
        self.assertEqual(migrated["role"], "admin")
        app.state.database_engine.dispose()

    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_KEY", "test-anon-key")
    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_URL", "https://auth.example.test")
    @patch("backend.airea_api.services.auth_service.httpx.post")
    def test_legacy_recovery_creates_supabase_auth_identity(self, supabase_post):
        email = f"legacy-recovery-{uuid.uuid4().hex}@example.com"
        salt, password_hash = hash_scrypt_password("Legacy-secure-password")
        with app.state.database_engine.begin() as connection:
            auth_service.users.create_user(
                connection,
                user_id=f"legacy-{uuid.uuid4().hex}",
                name="Legacy Citizen",
                email=email,
                password_salt=salt,
                password_hash=password_hash,
                password_scheme="scrypt",
                locality="Suba",
                favorite_station_id="RMCAB-BOG-08",
                health_profile="general",
                notifications_enabled=False,
                role="citizen",
            )

        signup_url = "https://auth.example.test/auth/v1/signup"
        recovery_url = "https://auth.example.test/auth/v1/recover?redirect_to=https%3A%2F%2Ftestserver%2F"
        supabase_post.side_effect = [
            httpx.Response(
                200,
                json={
                    "user": {
                        "id": uuid.uuid4().hex,
                        "email": email,
                        "identities": [{"identity_id": "test"}],
                        "user_metadata": {},
                    }
                },
                request=httpx.Request("POST", signup_url),
            ),
            httpx.Response(
                200,
                json={"message": "Recovery email sent."},
                request=httpx.Request("POST", recovery_url),
            ),
        ]

        with app.state.database_engine.connect() as connection:
            with connection.begin():
                auth_service.request_password_recovery(
                    connection, email, "https://testserver"
                )

        self.assertEqual(supabase_post.call_args_list[0].args[0], signup_url)
        self.assertEqual(supabase_post.call_args_list[1].args[0], recovery_url)
        with app.state.database_engine.connect() as connection:
            migrated_scheme = connection.execute(
                text("SELECT password_scheme FROM users WHERE email = :email"),
                {"email": email},
            ).scalar_one()
        self.assertEqual(migrated_scheme, "supabase")
        app.state.database_engine.dispose()

    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_KEY", "test-anon-key")
    @patch("backend.airea_api.services.auth_service.SUPABASE_AUTH_URL", "https://auth.example.test")
    @patch("backend.airea_api.services.auth_service.httpx.put")
    def test_password_reset_uses_supabase_recovery_token(self, supabase_put):
        supabase_put.return_value = httpx.Response(
            200,
            json={"id": "test-user"},
            request=httpx.Request("PUT", "https://auth.example.test/auth/v1/user"),
        )

        with TestClient(app, base_url="https://testserver") as client:
            response = client.post(
                "/api/auth/reset-password",
                headers={"Origin": "https://testserver"},
                json={
                    "accessToken": "supabase-recovery-token",
                    "password": "A-new-secure-password",
                },
            )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {"ok": True})
        self.assertEqual(
            supabase_put.call_args.kwargs["headers"],
            {
                "apikey": "test-anon-key",
                "Authorization": "Bearer supabase-recovery-token",
            },
        )
        self.assertEqual(
            supabase_put.call_args.kwargs["json"],
            {"password": "A-new-secure-password"},
        )

    def test_supabase_login_errors_are_generic(self):
        response = httpx.Response(
            400,
            json={"code": "invalid_credentials", "message": "provider detail"},
            request=httpx.Request("POST", "https://auth.example.test/auth/v1/token"),
        )
        with (
            patch.object(auth_service, "SUPABASE_AUTH_URL", "https://auth.example.test"),
            patch.object(auth_service, "SUPABASE_AUTH_KEY", "test-anon-key"),
            patch.object(auth_service.httpx, "post", return_value=response) as post,
        ):
            with self.assertRaises(ServiceError) as raised:
                auth_service._supabase_auth_request(
                    "token?grant_type=password",
                    {"email": "test@example.com", "password": "wrong-password"},
                    is_login=True,
                )
        self.assertEqual(raised.exception.status_code, 401)
        self.assertEqual(raised.exception.message, "Correo o contraseña incorrectos.")
        self.assertNotIn("provider detail", raised.exception.message)
        self.assertEqual(
            post.call_args.kwargs["headers"], {"apikey": "test-anon-key"}
        )

    def test_missing_supabase_auth_configuration_fails_explicitly(self):
        with (
            patch.object(auth_service, "SUPABASE_AUTH_URL", ""),
            patch.object(auth_service, "SUPABASE_AUTH_KEY", ""),
            patch.object(auth_service.httpx, "post") as post,
        ):
            with self.assertRaises(ServiceError) as raised:
                auth_service._supabase_auth_request(
                    "token?grant_type=password",
                    {"email": "test@example.com", "password": "test-password"},
                    is_login=True,
                )
        self.assertEqual(raised.exception.status_code, 503)
        self.assertIn("SUPABASE_URL", raised.exception.message)
        post.assert_not_called()

    def test_existing_database_migration_preserves_users_roles_and_hashes(self):
        from backend.airea_api.db.database import initialize_database

        with tempfile.TemporaryDirectory(prefix="airea-legacy-db-") as directory:
            engine = create_engine(
                f"sqlite:///{(Path(directory) / 'legacy.sqlite').as_posix()}"
            )
            salt, password_hash = hash_scrypt_password("legacy-password")
            try:
                with engine.begin() as connection:
                    connection.exec_driver_sql("""
                        CREATE TABLE users (
                            id TEXT PRIMARY KEY,
                            name TEXT NOT NULL,
                            email TEXT NOT NULL UNIQUE,
                            password_salt TEXT NOT NULL,
                            password_hash TEXT NOT NULL,
                            locality TEXT NOT NULL,
                            favorite_station_id TEXT NOT NULL,
                            health_profile TEXT NOT NULL,
                            notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
                            role TEXT NOT NULL DEFAULT 'citizen',
                            created_at TIMESTAMP WITH TIME ZONE NOT NULL
                        )
                    """)
                    connection.execute(
                        text("""
                            INSERT INTO users (
                                id, name, email, password_salt, password_hash,
                                locality, favorite_station_id, health_profile,
                                notifications_enabled, role, created_at
                            ) VALUES (
                                'legacy-user', 'Legacy Admin', 'legacy@example.com',
                                :salt, :password_hash, 'Kennedy', 'RMCAB-BOG-16',
                                'general', TRUE, 'admin', '2026-01-01T00:00:00+00:00'
                            )
                        """),
                        {"salt": salt, "password_hash": password_hash},
                    )

                initialize_database(engine)

                with engine.connect() as connection:
                    migrated = connection.execute(
                        text("""
                            SELECT users.password_hash, users.password_salt,
                                users.password_scheme, roles.name AS role
                            FROM users JOIN roles ON roles.id = users.role_id
                            WHERE users.id = 'legacy-user'
                        """)
                    ).mappings().one()
                self.assertEqual(migrated["password_hash"], password_hash)
                self.assertEqual(migrated["password_salt"], salt)
                self.assertEqual(migrated["password_scheme"], "scrypt")
                self.assertEqual(migrated["role"], "admin")
                with self.assertRaises(IntegrityError):
                    with engine.begin() as connection:
                        connection.execute(
                            text("""
                                UPDATE users SET role_id = 'missing-role'
                                WHERE id = 'legacy-user'
                            """)
                        )
            finally:
                engine.dispose()

    @classmethod
    def tearDownClass(cls):
        _test_directory.cleanup()


if __name__ == "__main__":
    unittest.main()
