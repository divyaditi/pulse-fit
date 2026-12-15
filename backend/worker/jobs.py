"""Durable PostgreSQL-backed internal job queue."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

from sqlalchemy import Result, text
from sqlalchemy.ext.asyncio import AsyncSession


@dataclass(frozen=True)
class ClaimedJob:
    """A job claim with an expiring lease."""

    job_id: str
    job_type: str
    schema_version: int
    dedup_key: str
    references: dict[str, Any]
    retry_count: int
    lease_token: str
    provider_idempotency_key: str


async def enqueue_job(
    session: AsyncSession,
    *,
    job_type: str,
    schema_version: int,
    dedup_key: str,
    references: dict[str, Any],
    due_at: datetime | None = None,
    max_retries: int = 8,
) -> str:
    """Persist one deduplicated due job inside the caller's transaction."""

    job_id = str(uuid4())
    provider_idempotency_key = f"{job_type}:{dedup_key}"
    await session.execute(
        text(
            """
            INSERT INTO work_job (
                job_id,
                job_type,
                schema_version,
                dedup_key,
                due_at,
                references_json,
                max_retries,
                provider_idempotency_key
            )
            VALUES (
                :job_id,
                :job_type,
                :schema_version,
                :dedup_key,
                :due_at,
                :references_json,
                :max_retries,
                :provider_idempotency_key
            )
            ON CONFLICT (dedup_key) DO NOTHING
            """,
        ),
        {
            "job_id": job_id,
            "job_type": job_type,
            "schema_version": schema_version,
            "dedup_key": dedup_key,
            "due_at": due_at or datetime.now(UTC),
            "references_json": json.dumps(references, sort_keys=True),
            "max_retries": max_retries,
            "provider_idempotency_key": provider_idempotency_key,
        },
    )
    return job_id


async def claim_due_job(
    session: AsyncSession,
    *,
    lease_seconds: int = 30,
) -> ClaimedJob | None:
    """Atomically claim one due job without depending on broker health."""

    lease_token = str(uuid4())
    now = datetime.now(UTC)
    lease_expires_at = now + timedelta(seconds=lease_seconds)
    dialect_name = session.bind.dialect.name if session.bind else ""
    if dialect_name == "postgresql":
        result = await _claim_due_job_postgres(
            session,
            lease_token=lease_token,
            now=now,
            lease_expires_at=lease_expires_at,
        )
    else:
        result = await _claim_due_job_sqlite(
            session,
            lease_token=lease_token,
            now=now,
            lease_expires_at=lease_expires_at,
        )
    row = result.mappings().first()
    if row is None:
        return None
    return ClaimedJob(
        job_id=row["job_id"],
        job_type=row["job_type"],
        schema_version=row["schema_version"],
        dedup_key=row["dedup_key"],
        references=json.loads(row["references_json"]),
        retry_count=row["retry_count"],
        lease_token=row["lease_token"],
        provider_idempotency_key=row["provider_idempotency_key"],
    )


async def _claim_due_job_postgres(
    session: AsyncSession,
    *,
    lease_token: str,
    now: datetime,
    lease_expires_at: datetime,
) -> Result[Any]:
    """Claim one job with PostgreSQL row skipping."""

    return await session.execute(
        text(
            """
            WITH candidate AS (
                SELECT job_id
                FROM work_job
                WHERE
                    due_at <= :now
                    AND (
                        status = 'pending'
                        OR (
                            status = 'running'
                            AND lease_expires_at <= :now
                        )
                    )
                    AND retry_count < max_retries
                ORDER BY due_at, created_at
                LIMIT 1
                FOR UPDATE SKIP LOCKED
            )
            UPDATE work_job
            SET
                status = 'running',
                lease_token = :lease_token,
                lease_expires_at = :lease_expires_at,
                updated_at = :now
            FROM candidate
            WHERE work_job.job_id = candidate.job_id
            RETURNING
                work_job.job_id,
                work_job.job_type,
                work_job.schema_version,
                work_job.dedup_key,
                work_job.references_json,
                work_job.retry_count,
                work_job.lease_token,
                work_job.provider_idempotency_key
            """,
        ),
        {
            "lease_token": lease_token,
            "now": now,
            "lease_expires_at": lease_expires_at,
        },
    )


async def _claim_due_job_sqlite(
    session: AsyncSession,
    *,
    lease_token: str,
    now: datetime,
    lease_expires_at: datetime,
) -> Result[Any]:
    """Claim one job using SQLite's single-writer atomic update."""

    return await session.execute(
        text(
            """
            UPDATE work_job
            SET
                status = 'running',
                lease_token = :lease_token,
                lease_expires_at = :lease_expires_at,
                updated_at = :now
            WHERE job_id = (
                SELECT job_id
                FROM work_job
                WHERE
                    due_at <= :now
                    AND (
                        status = 'pending'
                        OR (
                            status = 'running'
                            AND lease_expires_at <= :now
                        )
                    )
                    AND retry_count < max_retries
                ORDER BY due_at, created_at
                LIMIT 1
            )
            RETURNING
                job_id,
                job_type,
                schema_version,
                dedup_key,
                references_json,
                retry_count,
                lease_token,
                provider_idempotency_key
            """,
        ),
        {
            "lease_token": lease_token,
            "now": now,
            "lease_expires_at": lease_expires_at,
        },
    )


async def complete_job(
    session: AsyncSession,
    *,
    job_id: str,
    lease_token: str,
) -> bool:
    """Mark a job succeeded only while the claim is current."""

    result = await session.execute(
        text(
            """
            UPDATE work_job
            SET
                status = 'succeeded',
                completed_at = :now,
                updated_at = :now
            WHERE
                job_id = :job_id
                AND lease_token = :lease_token
                AND status = 'running'
            """,
        ),
        {
            "job_id": job_id,
            "lease_token": lease_token,
            "now": datetime.now(UTC),
        },
    )
    return result.rowcount == 1


async def fail_job(
    session: AsyncSession,
    *,
    job_id: str,
    lease_token: str,
    error: str,
    retry_delay_seconds: int = 30,
) -> bool:
    """Record retry state or preserve the job as failed for review."""

    now = datetime.now(UTC)
    next_due_at = now + timedelta(seconds=retry_delay_seconds)
    result = await session.execute(
        text(
            """
            UPDATE work_job
            SET
                retry_count = retry_count + 1,
                status = CASE
                    WHEN retry_count + 1 >= max_retries THEN 'failed'
                    ELSE 'pending'
                END,
                due_at = CASE
                    WHEN retry_count + 1 >= max_retries THEN due_at
                    ELSE :next_due_at
                END,
                lease_token = NULL,
                lease_expires_at = NULL,
                last_error = :error,
                updated_at = :now
            WHERE
                job_id = :job_id
                AND lease_token = :lease_token
                AND status = 'running'
            """,
        ),
        {
            "job_id": job_id,
            "lease_token": lease_token,
            "error": error,
            "now": now,
            "next_due_at": next_due_at,
        },
    )
    return result.rowcount == 1


async def recover_abandoned_jobs(session: AsyncSession) -> int:
    """Release expired job leases back to the due queue."""

    result = await session.execute(
        text(
            """
            UPDATE work_job
            SET
                status = 'pending',
                lease_token = NULL,
                lease_expires_at = NULL,
                updated_at = :now
            WHERE
                status = 'running'
                AND lease_expires_at <= :now
            """,
        ),
        {"now": datetime.now(UTC)},
    )
    return result.rowcount or 0
