"""Recovery tests for durable jobs and outbox delivery."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest import TestCase

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from worker.broker import InMemoryDurableBroker
from worker.events import DomainEvent
from worker.jobs import claim_due_job, enqueue_job
from worker.main import run_job_once
from worker.outbox import (
    add_outbox_event,
    apply_delivery,
    claim_pending_event,
    consume_once,
    mark_published,
    relay_once,
)

SCHEMA_SQL = """
CREATE TABLE work_job (
    job_id TEXT PRIMARY KEY,
    job_type TEXT NOT NULL,
    schema_version INTEGER NOT NULL,
    dedup_key TEXT NOT NULL UNIQUE,
    due_at DATETIME NOT NULL,
    references_json TEXT NOT NULL DEFAULT '{}',
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 8,
    status TEXT NOT NULL DEFAULT 'pending',
    lease_token TEXT,
    lease_expires_at DATETIME,
    provider_idempotency_key TEXT NOT NULL,
    last_error TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME
);

CREATE TABLE work_outbox (
    event_id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    schema_version INTEGER NOT NULL,
    occurred_at DATETIME NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    aggregate_version INTEGER NOT NULL,
    correlation_id TEXT NOT NULL,
    payload_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 8,
    lease_token TEXT,
    lease_expires_at DATETIME,
    published_at DATETIME,
    last_error TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE work_subscriber_receipt (
    subscriber_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    aggregate_version INTEGER NOT NULL,
    processed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    effect_key TEXT NOT NULL,
    PRIMARY KEY (subscriber_id, event_id)
);

CREATE TABLE work_local_effect (
    effect_key TEXT PRIMARY KEY,
    subscriber_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    aggregate_version INTEGER NOT NULL,
    effect_type TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE work_projection_state (
    subscriber_id TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    aggregate_version INTEGER NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (subscriber_id, aggregate_type, aggregate_id)
);
"""


@pytest.fixture
async def session_factory() -> async_sessionmaker:
    """Create an isolated async SQLite database for recovery tests."""

    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with engine.begin() as connection:
        for statement in SCHEMA_SQL.strip().split(";"):
            if statement.strip():
                await connection.execute(text(statement))
    try:
        yield factory
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_rollback_keeps_jobs_and_events_invisible(
    session_factory: async_sessionmaker,
) -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-003
    AC-004 verifies rolled back work is not delivered or executed.
    """

    event = _event("event-rollback", aggregate_version=1)
    async with session_factory() as session:
        await enqueue_job(
            session,
            job_type="projection.refresh",
            schema_version=1,
            dedup_key="rollback-job",
            references={"aggregate_id": "membership-1"},
        )
        await add_outbox_event(session, event)
        await session.rollback()

    broker = InMemoryDurableBroker()
    claimed_job = None
    async with session_factory() as session:
        claimed_job = await claim_due_job(session)
        await session.commit()
    relayed = await relay_once(session_factory, broker)

    checks = TestCase()
    checks.assertIsNone(claimed_job)
    checks.assertFalse(relayed)
    checks.assertEqual(broker.published_count, 0)


@pytest.mark.asyncio
async def test_lost_confirmation_redelivers_once_with_single_effect(
    session_factory: async_sessionmaker,
) -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-003
    AC-004 verifies at-least-once transport and one committed effect.
    """

    event = _event("event-lost-confirmation", aggregate_version=1)
    async with session_factory() as session:
        await add_outbox_event(session, event)
        await session.commit()

    broker = InMemoryDurableBroker()
    broker.lose_next_confirmation = True

    first_relay = await relay_once(session_factory, broker)
    second_relay = await relay_once(session_factory, broker)
    first_consume = await consume_once(
        session_factory,
        broker,
        subscriber_id="reporting-projection",
        effect_type="projection_applied",
    )
    await broker.pull("reporting-projection")
    duplicate_result = None
    async with session_factory() as session:
        duplicate_result = await apply_delivery(
            session,
            subscriber_id="reporting-projection",
            event=event,
            effect_type="projection_applied",
        )
        await session.commit()

    async with session_factory() as session:
        effect_count = await session.scalar(
            text("SELECT COUNT(*) FROM work_local_effect"),
        )
        receipt_count = await session.scalar(
            text("SELECT COUNT(*) FROM work_subscriber_receipt"),
        )
        published_status = await session.scalar(
            text(
                """
                SELECT status
                FROM work_outbox
                WHERE event_id = :event_id
                """,
            ),
            {"event_id": event.event_id},
        )

    checks = TestCase()
    checks.assertTrue(first_relay)
    checks.assertTrue(second_relay)
    checks.assertEqual(broker.published_count, 1)
    checks.assertEqual(
        broker.publish_attempts[event.event_id],
        2,
        "lost confirmation should republish with the stable event ID",
    )
    checks.assertEqual(first_consume, 1)
    checks.assertFalse(duplicate_result.applied)
    checks.assertEqual(effect_count, 1)
    checks.assertEqual(receipt_count, 1)
    checks.assertEqual(published_status, "published")


@pytest.mark.asyncio
async def test_broker_outage_does_not_block_due_jobs(
    session_factory: async_sessionmaker,
) -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-003
    AC-004 verifies jobs run while event transport is unavailable.
    """

    event = _event("event-broker-outage", aggregate_version=1)
    handled: list[str] = []
    async with session_factory() as session:
        await enqueue_job(
            session,
            job_type="notification.dispatch",
            schema_version=1,
            dedup_key="job-broker-independent",
            references={"notification_id": "notification-1"},
        )
        await add_outbox_event(session, event)
        await session.commit()

    async def handler(
        provider_idempotency_key: str,
        references: dict[str, object],
    ) -> None:
        handled.append(provider_idempotency_key)
        checks = TestCase()
        checks.assertEqual(references["notification_id"], "notification-1")

    broker = InMemoryDurableBroker()
    broker.available = False
    job_ran = await run_job_once(session_factory, handler)
    relay_attempted = await relay_once(session_factory, broker)

    broker.available = True
    relay_recovered = await relay_once(session_factory, broker)

    async with session_factory() as session:
        job_status = await session.scalar(
            text("SELECT status FROM work_job WHERE dedup_key = :dedup_key"),
            {"dedup_key": "job-broker-independent"},
        )
        outbox_status = await session.scalar(
            text("SELECT status FROM work_outbox WHERE event_id = :event_id"),
            {"event_id": event.event_id},
        )

    checks = TestCase()
    checks.assertTrue(job_ran)
    checks.assertTrue(relay_attempted)
    checks.assertTrue(relay_recovered)
    checks.assertEqual(job_status, "succeeded")
    checks.assertEqual(outbox_status, "published")
    checks.assertEqual(
        handled,
        ["notification.dispatch:job-broker-independent"],
    )


@pytest.mark.asyncio
async def test_expired_lease_recovers_and_stale_delivery_is_ignored(
    session_factory: async_sessionmaker,
) -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-003
    AC-004 verifies lease recovery and stale delivery protection.
    """

    event_v2 = _event("event-version-2", aggregate_version=2)
    event_v1 = _event("event-version-1", aggregate_version=1)
    async with session_factory() as session:
        await enqueue_job(
            session,
            job_type="projection.refresh",
            schema_version=1,
            dedup_key="lease-recovery",
            references={"aggregate_id": "membership-1"},
            due_at=datetime.now(UTC) - timedelta(seconds=10),
        )
        await session.commit()

    async with session_factory() as session:
        first_claim = await claim_due_job(session, lease_seconds=-1)
        await session.commit()
    async with session_factory() as session:
        second_claim = await claim_due_job(session)
        await session.commit()

    async with session_factory() as session:
        fresh_result = await apply_delivery(
            session,
            subscriber_id="reporting-projection",
            event=event_v2,
            effect_type="projection_applied",
        )
        stale_result = await apply_delivery(
            session,
            subscriber_id="reporting-projection",
            event=event_v1,
            effect_type="projection_applied",
        )
        await session.commit()

    async with session_factory() as session:
        effect_count = await session.scalar(
            text("SELECT COUNT(*) FROM work_local_effect"),
        )
        receipt_count = await session.scalar(
            text("SELECT COUNT(*) FROM work_subscriber_receipt"),
        )

    checks = TestCase()
    checks.assertIsNotNone(first_claim)
    checks.assertIsNotNone(second_claim)
    checks.assertNotEqual(first_claim.lease_token, second_claim.lease_token)
    checks.assertTrue(fresh_result.applied)
    checks.assertTrue(stale_result.stale)
    checks.assertEqual(effect_count, 1)
    checks.assertEqual(receipt_count, 2)


@pytest.mark.asyncio
async def test_relay_replay_preserves_event_time_and_requires_current_lease(
    session_factory: async_sessionmaker,
) -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-003
    AC-004 verifies replay keeps the event envelope and fences stale claims.
    """

    occurred_at = datetime(2025, 1, 2, 3, 4, 5, tzinfo=UTC)
    event = DomainEvent.create(
        event_id="event-preserved-time",
        event_type="membership.changed",
        schema_version=1,
        aggregate_type="membership",
        aggregate_id="membership-1",
        aggregate_version=3,
        correlation_id="correlation-1",
        payload={"membership_id": "membership-1"},
        occurred_at=occurred_at,
    )
    async with session_factory() as session:
        await add_outbox_event(session, event)
        await session.commit()

    async with session_factory() as session:
        claimed = await claim_pending_event(session, lease_seconds=-1)
        await session.commit()

    async with session_factory() as session:
        stale_marked = await mark_published(
            session,
            event_id=event.event_id,
            lease_token=claimed.lease_token,
        )
        await session.commit()

    async with session_factory() as session:
        status = await session.scalar(
            text("SELECT status FROM work_outbox WHERE event_id = :event_id"),
            {"event_id": event.event_id},
        )

    checks = TestCase()
    checks.assertEqual(claimed.event.occurred_at, occurred_at)
    checks.assertFalse(stale_marked)
    checks.assertEqual(status, "publishing")


def _event(event_id: str, *, aggregate_version: int) -> DomainEvent:
    """Build a stable test event envelope."""

    return DomainEvent.create(
        event_id=event_id,
        event_type="membership.changed",
        schema_version=1,
        aggregate_type="membership",
        aggregate_id="membership-1",
        aggregate_version=aggregate_version,
        correlation_id="correlation-1",
        payload={
            "membership_id": "membership-1",
            "status": "active",
            "raw_card_number": "not-approved",
        },
    )
