# Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
# SPDX-License-Identifier: Apache-2.0

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy.engine import Engine


def upgrade_database(engine: Engine) -> None:
    config = Config()
    config.set_main_option(
        "script_location", str(Path(__file__).resolve().parent)
    )
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
