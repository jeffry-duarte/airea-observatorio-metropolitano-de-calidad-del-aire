# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

"""Assign and protect the AIREA superadministrator role.

Revision ID: 20261213_02
Revises: 20261108_01
"""

from alembic import op
import sqlalchemy as sa

from backend.airea_api.core.config import SUPERADMIN_EMAIL


revision = "20261213_02"
down_revision = "20261108_01"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    bind.execute(
        sa.text(
            "INSERT INTO roles (id, name) VALUES ('superadmin', 'superadmin') "
            "ON CONFLICT (id) DO NOTHING"
        )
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
        "La asignación del superadministrador no se puede revertir de forma segura."
    )
