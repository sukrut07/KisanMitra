"""Isolated API process for the browser suite."""

import os
import secrets
from tempfile import TemporaryDirectory

import uvicorn
from alembic import command
from alembic.config import Config
from sqlalchemy.orm import Session

if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        os.environ["DATABASE_URL"] = "sqlite:///" + directory + "/browser.db"
        os.environ["VISION_MODEL_PATH"] = os.getenv("KM_E2E_MODEL", "")
        os.environ["PUBLIC_APP_URL"] = "https://phone.example.test"
        from app.db import engine
        from app.security import add_account, Account

        command.upgrade(Config("alembic.ini"), "head")
        with Session(engine) as s:
            add_account(
                s,
                Account(name="reviewer", password=os.environ["KM_TEST_PASSWORD"]),
                "expert",
            )
        uvicorn.run("app.main:api", host="127.0.0.1", port=8019)
