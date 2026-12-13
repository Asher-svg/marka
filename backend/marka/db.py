from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings

_sqlite = settings.db_url.startswith("sqlite")
engine = create_engine(
    settings.db_url,
    # Wait up to 30 s for a competing writer instead of failing at once.
    connect_args={"check_same_thread": False, "timeout": 30} if _sqlite else {},
    future=True,
)

if _sqlite:

    @event.listens_for(engine, "connect")
    def _pragmas(conn, _):  # pragma: no cover - driver hook
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA journal_mode=WAL")
        cur.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    from . import models  # noqa: F401  register tables

    Base.metadata.create_all(engine)
