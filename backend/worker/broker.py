"""Broker abstractions and a durable in-memory broker for tests."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import Protocol

from worker.events import DomainEvent


class BrokerError(RuntimeError):
    """Base class for broker publish and delivery errors."""


class BrokerUnavailableError(BrokerError):
    """Raised when the broker cannot accept a publish."""


class AmbiguousPublishError(BrokerError):
    """Raised when durable acceptance may have happened."""


class Broker(Protocol):
    """Durable event broker interface used by the outbox relay."""

    async def publish(self, event: DomainEvent) -> None:
        """Durably publish one event or raise a broker error."""

    async def pull(self, subscriber_id: str) -> list[DomainEvent]:
        """Return unacknowledged events for a subscriber."""

    async def acknowledge(self, subscriber_id: str, event_id: str) -> None:
        """Acknowledge delivery after the subscriber commits locally."""


@dataclass(frozen=True)
class PublishedEvent:
    """Stored broker publication with a stable event identity."""

    event: DomainEvent


class InMemoryDurableBroker:
    """Small broker double with durable IDs and at-least-once delivery."""

    def __init__(self) -> None:
        self._published: dict[str, PublishedEvent] = {}
        self._acknowledged: dict[str, set[str]] = defaultdict(set)
        self.available = True
        self.lose_next_confirmation = False
        self.publish_attempts: dict[str, int] = defaultdict(int)

    @property
    def published_count(self) -> int:
        """Return the number of distinct durably accepted events."""

        return len(self._published)

    async def publish(self, event: DomainEvent) -> None:
        """Accept an event durably, optionally hiding confirmation once."""

        self.publish_attempts[event.event_id] += 1
        if not self.available:
            raise BrokerUnavailableError("broker is unavailable")

        self._published.setdefault(
            event.event_id,
            PublishedEvent(event=event),
        )
        if self.lose_next_confirmation:
            self.lose_next_confirmation = False
            raise AmbiguousPublishError("publish confirmation was lost")

    async def pull(self, subscriber_id: str) -> list[DomainEvent]:
        """Return every event that still needs acknowledgement."""

        acknowledged = self._acknowledged[subscriber_id]
        return [
            stored.event
            for event_id, stored in self._published.items()
            if event_id not in acknowledged
        ]

    async def acknowledge(self, subscriber_id: str, event_id: str) -> None:
        """Record subscriber acknowledgement for one delivery."""

        self._acknowledged[subscriber_id].add(event_id)
