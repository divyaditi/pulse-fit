"""Versioned domain event envelopes for the worker relay."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from types import MappingProxyType
from typing import Any
from uuid import uuid4

APPROVED_PAYLOAD_KEYS = frozenset(
    {
        "branch_id",
        "class_id",
        "membership_id",
        "notification_id",
        "projection_kind",
        "reason",
        "status",
    },
)


@dataclass(frozen=True)
class DomainEvent:
    """A minimal committed domain event envelope."""

    event_type: str
    schema_version: int
    aggregate_type: str
    aggregate_id: str
    aggregate_version: int
    correlation_id: str
    payload: MappingProxyType[str, Any] = field(
        default_factory=lambda: MappingProxyType({}),
    )
    event_id: str = field(default_factory=lambda: str(uuid4()))
    occurred_at: datetime = field(default_factory=lambda: datetime.now(UTC))

    @classmethod
    def create(
        cls,
        *,
        event_type: str,
        schema_version: int,
        aggregate_type: str,
        aggregate_id: str,
        aggregate_version: int,
        correlation_id: str,
        payload: dict[str, Any] | None = None,
        event_id: str | None = None,
        occurred_at: datetime | None = None,
    ) -> DomainEvent:
        """Build an event after enforcing the approved payload allowlist."""

        approved_payload = approve_payload(payload or {})
        return cls(
            event_id=event_id or str(uuid4()),
            event_type=event_type,
            schema_version=schema_version,
            aggregate_type=aggregate_type,
            aggregate_id=aggregate_id,
            aggregate_version=aggregate_version,
            correlation_id=correlation_id,
            payload=MappingProxyType(approved_payload),
            occurred_at=occurred_at or datetime.now(UTC),
        )


def approve_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """Return only payload fields approved for event publication."""

    return {
        key: value
        for key, value in payload.items()
        if key in APPROVED_PAYLOAD_KEYS
    }
