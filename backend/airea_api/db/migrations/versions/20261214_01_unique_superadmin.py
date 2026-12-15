# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

"""Restrict the superadministrator role to the designated account."""

from alembic import op
import sqlalchemy as sa

from backend.airea_api.core.config import SUPERADMIN_EMAIL


revision = "20261214_01"
down_revision = "20261213_02"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    bind.execute(
        sa.text("""
            UPDATE users
            SET role = 'admin', role_id = 'admin'
            WHERE (role = 'superadmin' OR role_id = 'superadmin')
                AND lower(email) != :email
        """),
        {"email": SUPERADMIN_EMAIL},
    )
    bind.execute(
        sa.text("""
            UPDATE users
            SET role = 'superadmin', role_id = 'superadmin'
            WHERE lower(email) = :email
        """),
        {"email": SUPERADMIN_EMAIL},
    )


def downgrade() -> None:
    raise RuntimeError(
        "La restricción de la cuenta superadministradora no se puede revertir de forma segura."
    )
