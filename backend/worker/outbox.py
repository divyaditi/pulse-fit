"""Transactional outbox relay and subscriber deduplication."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

from sqlalchemy import Result, text
from sqlalchemy.ext.asyncio import AsyncSession

from worker.broker import Broker, BrokerError
from worker.events import DomainEvent
from worker.jobs import enqueue_job


@dataclass(frozen=True)
class ClaimedEvent:
    """Outbox event claim with a fencing token."""

    event: DomainEvent
    lease_token: str
    retry_count: int


@dataclass(frozen=True)
class DeliveryResult:
    """Subscriber delivery result."""

    applied: bool
    acknowledged: bool
    stale: bool = False


async def add_outbox_event(
    session: AsyncSession,
    event: DomainEvent,
) -> None:
    """Store an event in the same transaction as the domain mutation."""

    await session.execute(
        text(
            """
            INSERT INTO work_outbox (
                event_id,
                event_type,
                schema_version,
                occurred_at,
                aggregate_type,
                aggregate_id,
                aggregate_version,
                correlation_id,
                payload_json
            )
            VALUES (
                :event_id,
                :event_type,
                :schema_version,
                :occurred_at,
                :aggregate_type,
                :aggregate_id,
                :aggregate_version,
                :correlation_id,
                :payload_json
            )
            """,
        ),
        _event_params(event),
    )


async def claim_pending_event(
    session: AsyncSession,
    *,
    lease_seconds: int = 30,
) -> ClaimedEvent | None:
    """Atomically claim one unpublished event."""

    lease_token = str(uuid4())
    now = datetime.now(UTC)
    lease_expires_at = now + timedelta(seconds=lease_seconds)
    dialect_name = session.bind.dialect.name if session.bind else ""
    if dialect_name == "postgresql":
        result = await _claim_event_postgres(
            session,
            lease_token=lease_token,
            now=now,
            lease_expires_at=lease_expires_at,
        )
    else:
        result = await _claim_event_sqlite(
            session,
            lease_token=lease_token,
            now=now,
            lease_expires_at=lease_expires_at,
        )
    row = result.mappings().first()
    if row is None:
        return None
    return ClaimedEvent(
        event=_event_from_row(row),
        lease_token=row["lease_token"],
        retry_count=row["retry_count"],
    )


async def _claim_event_postgres(
    session: AsyncSession,
    *,
    lease_token: str,
    now: datetime,
    lease_expires_at: datetime,
) -> Result[Any]:
    """Claim one event with PostgreSQL row skipping."""

    return await session.execute(
        text(
            """
            WITH candidate AS (
                SELECT event_id
                FROM work_outbox
                WHERE
                    status IN ('pending', 'publishing')
                    AND published_at IS NULL
                    AND (
                        lease_expires_at IS NULL
                        OR lease_expires_at <= :now
                    )
                    AND retry_count < max_retries
                ORDER BY occurred_at, created_at
                LIMIT 1
                FOR UPDATE SKIP LOCKED
            )
            UPDATE work_outbox
            SET
                status = 'publishing',
                lease_token = :lease_token,
                lease_expires_at = :lease_expires_at,
                updated_at = :now
            FROM candidate
            WHERE work_outbox.event_id = candidate.event_id
            RETURNING
                work_outbox.event_id,
                work_outbox.event_type,
                work_outbox.schema_version,
                work_outbox.occurred_at,
                work_outbox.aggregate_type,
                work_outbox.aggregate_id,
                work_outbox.aggregate_version,
                work_outbox.correlation_id,
                work_outbox.payload_json,
                work_outbox.lease_token,
                work_outbox.retry_count
            """,
        ),
        {
            "lease_token": lease_token,
            "now": now,
            "lease_expires_at": lease_expires_at,
        },
    )


async def _claim_event_sqlite(
    session: AsyncSession,
    *,
    lease_token: str,
    now: datetime,
    lease_expires_at: datetime,
) -> Result[Any]:
    """Claim one event using SQLite's single-writer atomic update."""

    return await session.execute(
        text(
            """
            UPDATE work_outbox
            SET
                status = 'publishing',
                lease_token = :lease_token,
                lease_expires_at = :lease_expires_at,
                updated_at = :now
            WHERE event_id = (
                SELECT event_id
                FROM work_outbox
                WHERE
                    status IN ('pending', 'publishing')
                    AND published_at IS NULL
                    AND (
                        lease_expires_at IS NULL
                        OR lease_expires_at <= :now
                    )
                    AND retry_count < max_retries
                ORDER BY occurred_at, created_at
                LIMIT 1
            )
            RETURNING
                event_id,
                event_type,
                schema_version,
                occurred_at,
                aggregate_type,
                aggregate_id,
                aggregate_version,
                correlation_id,
                payload_json,
                lease_token,
                retry_count
            """,
        ),
        {
            "lease_token": lease_token,
            "now": now,
            "lease_expires_at": lease_expires_at,
        },
    )


async def mark_published(
    session: AsyncSession,
    *,
    event_id: str,
    lease_token: str,
) -> bool:
    """Mark publish complete only if the relay still owns the claim."""

    result = await session.execute(
        text(
            """
            UPDATE work_outbox
            SET
                status = 'published',
                published_at = :now,
                updated_at = :now
            WHERE
                event_id = :event_id
                AND lease_token = :lease_token
                AND status = 'publishing'
                AND lease_expires_at > :now
            """,
        ),
        {
            "event_id": event_id,
            "lease_token": lease_token,
            "now": datetime.now(UTC),
        },
    )
    return result.rowcount == 1


async def record_publish_failure(
    session: AsyncSession,
    *,
    event_id: str,
    lease_token: str,
    error: str,
    retry_delay_seconds: int = 30,
) -> bool:
    """Record a retryable or exhausted publish failure."""

    now = datetime.now(UTC)
    result = await session.execute(
        text(
            """
            UPDATE work_outbox
            SET
                retry_count = retry_count + 1,
                status = CASE
                    WHEN retry_count + 1 >= max_retries THEN 'failed'
                    ELSE 'pending'
                END,
                lease_token = NULL,
                lease_expires_at = CASE
                    WHEN retry_count + 1 >= max_retries THEN NULL
                    ELSE :next_due_at
                END,
                last_error = :error,
                updated_at = :now
            WHERE
                event_id = :event_id
                AND lease_token = :lease_token
                AND status = 'publishing'
            """,
        ),
        {
            "event_id": event_id,
            "lease_token": lease_token,
            "error": error,
            "now": now,
            "next_due_at": now + timedelta(seconds=retry_delay_seconds),
        },
    )
    return result.rowcount == 1


async def recover_abandoned_events(session: AsyncSession) -> int:
    """Release expired relay claims for bounded replay."""

    result = await session.execute(
        text(
            """
            UPDATE work_outbox
            SET
                status = 'pending',
                lease_token = NULL,
                lease_expires_at = NULL,
                updated_at = :now
            WHERE
                status = 'publishing'
                AND lease_expires_at <= :now
            """,
        ),
        {"now": datetime.now(UTC)},
    )
    return result.rowcount or 0


async def relay_once(
    session_factory: Any,
    broker: Broker,
    *,
    lease_seconds: int = 30,
) -> bool:
    """Claim, commit, publish, and confirm one outbox event."""

    async with session_factory() as session:
        claimed = await claim_pending_event(
            session,
            lease_seconds=lease_seconds,
        )
        await session.commit()
    if claimed is None:
        return False

    try:
        await broker.publish(claimed.event)
    except BrokerError as exc:
        async with session_factory() as session:
            await record_publish_failure(
                session,
                event_id=claimed.event.event_id,
                lease_token=claimed.lease_token,
                error=exc.__class__.__name__,
                retry_delay_seconds=0,
            )
            await session.commit()
        return True

    async with session_factory() as session:
        await mark_published(
            session,
            event_id=claimed.event.event_id,
            lease_token=claimed.lease_token,
        )
        await session.commit()
    return True


async def apply_delivery(
    session: AsyncSession,
    *,
    subscriber_id: str,
    event: DomainEvent,
    effect_type: str,
    defer_job_type: str | None = None,
) -> DeliveryResult:
    """Commit subscriber deduplication and one local effect atomically."""

    existing = await session.execute(
        text(
            """
            SELECT 1
            FROM work_subscriber_receipt
            WHERE subscriber_id = :subscriber_id AND event_id = :event_id
            """,
        ),
        {"subscriber_id": subscriber_id, "event_id": event.event_id},
    )
    if existing.first() is not None:
        return DeliveryResult(applied=False, acknowledged=True)

    stale = await _is_stale_delivery(
        session,
        subscriber_id=subscriber_id,
        event=event,
    )
    if stale:
        effect_key = f"{subscriber_id}:{event.event_id}:stale"
    else:
        effect_key = f"{subscriber_id}:{event.event_id}:{effect_type}"

    await session.execute(
        text(
            """
            INSERT INTO work_subscriber_receipt (
                subscriber_id,
                event_id,
                aggregate_type,
                aggregate_id,
                aggregate_version,
                effect_key
            )
            VALUES (
                :subscriber_id,
                :event_id,
                :aggregate_type,
                :aggregate_id,
                :aggregate_version,
                :effect_key
            )
            """,
        ),
        {
            "subscriber_id": subscriber_id,
            "event_id": event.event_id,
            "aggregate_type": event.aggregate_type,
            "aggregate_id": event.aggregate_id,
            "aggregate_version": event.aggregate_version,
            "effect_key": effect_key,
        },
    )
    if stale:
        return DeliveryResult(applied=False, acknowledged=True, stale=True)

    await _upsert_projection_state(
        session,
        subscriber_id=subscriber_id,
        event=event,
    )
    if defer_job_type is None:
        await session.execute(
            text(
                """
                INSERT INTO work_local_effect (
                    effect_key,
                    subscriber_id,
                    event_id,
                    aggregate_type,
                    aggregate_id,
                    aggregate_version,
                    effect_type
                )
                VALUES (
                    :effect_key,
                    :subscriber_id,
                    :event_id,
                    :aggregate_type,
                    :aggregate_id,
                    :aggregate_version,
                    :effect_type
                )
                """,
            ),
            {
                "effect_key": effect_key,
                "subscriber_id": subscriber_id,
                "event_id": event.event_id,
                "aggregate_type": event.aggregate_type,
                "aggregate_id": event.aggregate_id,
                "aggregate_version": event.aggregate_version,
                "effect_type": effect_type,
            },
        )
    else:
        await enqueue_job(
            session,
            job_type=defer_job_type,
            schema_version=event.schema_version,
            dedup_key=effect_key,
            references={
                "event_id": event.event_id,
                "aggregate_id": event.aggregate_id,
            },
        )
    return DeliveryResult(applied=True, acknowledged=True)


async def consume_once(
    session_factory: Any,
    broker: Broker,
    *,
    subscriber_id: str,
    effect_type: str,
) -> int:
    """Apply and acknowledge currently available broker deliveries."""

    applied_or_seen = 0
    for event in await broker.pull(subscriber_id):
        async with session_factory() as session:
            result = await apply_delivery(
                session,
                subscriber_id=subscriber_id,
                event=event,
                effect_type=effect_type,
            )
            await session.commit()
        if result.acknowledged:
            await broker.acknowledge(subscriber_id, event.event_id)
            applied_or_seen += 1
    return applied_or_seen


def _event_params(event: DomainEvent) -> dict[str, Any]:
    """Return SQL parameters for an event envelope."""

    return {
        "event_id": event.event_id,
        "event_type": event.event_type,
        "schema_version": event.schema_version,
        "occurred_at": event.occurred_at,
        "aggregate_type": event.aggregate_type,
        "aggregate_id": event.aggregate_id,
        "aggregate_version": event.aggregate_version,
        "correlation_id": event.correlation_id,
        "payload_json": json.dumps(dict(event.payload), sort_keys=True),
    }


def _event_from_row(row: Any) -> DomainEvent:
    """Build a domain event from an outbox result row."""

    payload = row["payload_json"]
    if isinstance(payload, str):
        payload_dict = json.loads(payload)
    else:
        payload_dict = dict(payload)
    return DomainEvent.create(
        event_id=row["event_id"],
        event_type=row["event_type"],
        schema_version=row["schema_version"],
        aggregate_type=row["aggregate_type"],
        aggregate_id=row["aggregate_id"],
        aggregate_version=row["aggregate_version"],
        correlation_id=row["correlation_id"],
        payload=payload_dict,
        occurred_at=_coerce_occurred_at(row["occurred_at"]),
    )


def _coerce_occurred_at(value: Any) -> datetime:
    """Return a timezone-aware event occurrence timestamp."""

    if isinstance(value, datetime):
        occurred_at = value
    elif isinstance(value, str):
        occurred_at = datetime.fromisoformat(value)
    else:
        raise TypeError("occurred_at must be a datetime or ISO timestamp")
    if occurred_at.tzinfo is None:
        return occurred_at.replace(tzinfo=UTC)
    return occurred_at


async def _is_stale_delivery(
    session: AsyncSession,
    *,
    subscriber_id: str,
    event: DomainEvent,
) -> bool:
    """Return whether this event would regress a projection."""

    result = await session.execute(
        text(
            """
            SELECT aggregate_version
            FROM work_projection_state
            WHERE
                subscriber_id = :subscriber_id
                AND aggregate_type = :aggregate_type
                AND aggregate_id = :aggregate_id
            """,
        ),
        {
            "subscriber_id": subscriber_id,
            "aggregate_type": event.aggregate_type,
            "aggregate_id": event.aggregate_id,
        },
    )
    current = result.scalar_one_or_none()
    return current is not None and current >= event.aggregate_version


async def _upsert_projection_state(
    session: AsyncSession,
    *,
    subscriber_id: str,
    event: DomainEvent,
) -> None:
    """Advance projection state without allowing stale regression."""

    await session.execute(
        text(
            """
            INSERT INTO work_projection_state (
                subscriber_id,
                aggregate_type,
                aggregate_id,
                aggregate_version
            )
            VALUES (
                :subscriber_id,
                :aggregate_type,
                :aggregate_id,
                :aggregate_version
            )
            ON CONFLICT (
                subscriber_id,
                aggregate_type,
                aggregate_id
            )
            DO UPDATE SET
                aggregate_version = excluded.aggregate_version,
                updated_at = CURRENT_TIMESTAMP
            WHERE
                work_projection_state.aggregate_version
                < excluded.aggregate_version
            """,
        ),
        {
            "subscriber_id": subscriber_id,
            "aggregate_type": event.aggregate_type,
            "aggregate_id": event.aggregate_id,
            "aggregate_version": event.aggregate_version,
        },
    )
