"""Separately runnable worker loops for jobs and outbox relay."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import async_sessionmaker

from db.session import create_sessionmaker
from worker.broker import Broker, InMemoryDurableBroker
from worker.jobs import claim_due_job, complete_job, fail_job
from worker.outbox import relay_once

logger = logging.getLogger(__name__)

JobHandler = Callable[[str, dict[str, object]], Awaitable[None]]


@dataclass(frozen=True)
class WorkerSettings:
    """Bounded worker loop settings."""

    poll_interval_seconds: float = 1.0
    lease_seconds: int = 30


async def run_job_once(
    session_factory: async_sessionmaker,
    handler: JobHandler,
    *,
    lease_seconds: int = 30,
) -> bool:
    """Claim, commit, execute, and finalize one internal job."""

    async with session_factory() as session:
        claimed = await claim_due_job(session, lease_seconds=lease_seconds)
        await session.commit()
    if claimed is None:
        return False

    try:
        await handler(
            claimed.provider_idempotency_key,
            claimed.references,
        )
    except Exception as exc:
        logger.warning(
            "durable job failed",
            extra={"job_id": claimed.job_id, "job_type": claimed.job_type},
        )
        async with session_factory() as session:
            await fail_job(
                session,
                job_id=claimed.job_id,
                lease_token=claimed.lease_token,
                error=exc.__class__.__name__,
                retry_delay_seconds=0,
            )
            await session.commit()
        return True

    async with session_factory() as session:
        await complete_job(
            session,
            job_id=claimed.job_id,
            lease_token=claimed.lease_token,
        )
        await session.commit()
    return True


async def run_forever(
    *,
    session_factory: async_sessionmaker | None = None,
    broker: Broker | None = None,
    job_handler: JobHandler | None = None,
    settings: WorkerSettings | None = None,
) -> None:
    """Run independent bounded job and relay loops."""

    resolved_settings = settings or WorkerSettings()
    resolved_factory = session_factory or create_sessionmaker()
    resolved_broker = broker or InMemoryDurableBroker()
    resolved_handler = job_handler or _noop_job_handler
    while True:
        await run_job_once(
            resolved_factory,
            resolved_handler,
            lease_seconds=resolved_settings.lease_seconds,
        )
        await relay_once(
            resolved_factory,
            resolved_broker,
            lease_seconds=resolved_settings.lease_seconds,
        )
        await asyncio.sleep(resolved_settings.poll_interval_seconds)


async def _noop_job_handler(
    provider_idempotency_key: str,
    references: dict[str, object],
) -> None:
    """Default handler for local worker smoke runs."""

    _ = (provider_idempotency_key, references)


def main() -> None:
    """Run the worker process."""

    logging.basicConfig(level=logging.INFO)
    asyncio.run(run_forever())


if __name__ == "__main__":
    main()
