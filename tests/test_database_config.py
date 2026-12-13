# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

import unittest
from unittest.mock import patch

from backend.airea_api.db import database


class SupabaseDatabaseConfigTests(unittest.TestCase):
    def test_database_url_rejects_different_auth_and_database_projects(self):
        with (
            patch.object(database, "TEST_DATABASE_URL", ""),
            patch.object(
                database,
                "SUPABASE_AUTH_URL",
                "https://auth-project.supabase.co",
            ),
            patch.object(
                database,
                "SUPABASE_DATABASE_URL",
                "postgresql://postgres:secret@db.database-project.supabase.co:5432/postgres",
            ),
            self.assertRaisesRegex(RuntimeError, "mismo proyecto"),
        ):
            database._database_url()

    def test_database_url_accepts_matching_supabase_projects(self):
        with (
            patch.object(database, "TEST_DATABASE_URL", ""),
            patch.object(
                database,
                "SUPABASE_AUTH_URL",
                "https://shared-project.supabase.co",
            ),
            patch.object(
                database,
                "SUPABASE_DATABASE_URL",
                "postgresql://postgres:secret@db.shared-project.supabase.co:5432/postgres",
            ),
        ):
            self.assertIn("db.shared-project.supabase.co", database._database_url())
