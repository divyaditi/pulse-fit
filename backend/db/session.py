"""Database session and audit boundaries."""

from __future__ import annotations

import os
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Protocol

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

DEFAULT_SQLITE_PATH = Path(__file__).resolve().parents[1] / "data" / "app.db"


def get_database_url() -> str:
    """Return the configured database URL with a local SQLite fallback."""

    return os.getenv(
        "DATABASE_URL",
        f"sqlite+aiosqlite:///{DEFAULT_SQLITE_PATH}",
    )


def normalize_async_database_url(url: str) -> str:
    """Return a SQLAlchemy async-driver URL."""

    if url.startswith("sqlite:///"):
        return url.replace("sqlite:///", "sqlite+aiosqlite:///", 1)
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+asyncpg://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url


@dataclass(frozen=True)
class DatabaseConfig:
    """Database runtime configuration."""

    url: str

    @classmethod
    def from_env(cls) -> DatabaseConfig:
        """Build configuration from environment variables."""

        return cls(url=normalize_async_database_url(get_database_url()))


class AuditSink(Protocol):
    """Append-only audit sink interface."""

    def append(
        self,
        *,
        actor_id: str,
        action: str,
        target_type: str,
        target_id: str,
        metadata: dict[str, Any] | None = None,
    ) -> None:
        """Append one restricted audit event."""


class RestrictedAuditSink:
    """Append-only audit sink that rejects protected routine log data."""

    _protected_keys = frozenset(
        {
            "card_number",
            "cvv",
            "password",
            "payment_token",
            "raw_token",
        },
    )

    def append(
        self,
        *,
        actor_id: str,
        action: str,
        target_type: str,
        target_id: str,
        metadata: dict[str, Any] | None = None,
    ) -> None:
        """Append one audit event to the restricted sink."""

        unsafe_keys = self._protected_keys.intersection(metadata or {})
        if unsafe_keys:
            raise ValueError("protected data is not allowed in audit metadata")
        # Real deployments wire this protocol to immutable managed storage.
        _ = (actor_id, action, target_type, target_id, metadata)


@lru_cache
def create_engine(url: str | None = None) -> AsyncEngine:
    """Create the configured async SQLAlchemy engine."""

    resolved_url = url or DatabaseConfig.from_env().url
    return create_async_engine(resolved_url, future=True)


def create_sessionmaker(
    engine: AsyncEngine | None = None,
) -> async_sessionmaker[AsyncSession]:
    """Create a FastAPI-friendly async session factory."""

    return async_sessionmaker(
        bind=engine or create_engine(),
        expire_on_commit=False,
    )


@asynccontextmanager
async def session_scope(
    session_factory: async_sessionmaker[AsyncSession] | None = None,
) -> AsyncGenerator[AsyncSession, None]:
    """Provide an async transaction boundary."""

    resolved_factory = session_factory or create_sessionmaker()
    async with resolved_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """Yield one request-scoped async database session."""

    async with session_scope() as session:
        yield session
