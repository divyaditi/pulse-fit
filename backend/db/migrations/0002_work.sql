-- Durable internal jobs and transactional outbox.
CREATE TABLE IF NOT EXISTS work_job (
    job_id TEXT PRIMARY KEY,
    job_type TEXT NOT NULL,
    schema_version INTEGER NOT NULL,
    dedup_key TEXT NOT NULL UNIQUE,
    due_at TIMESTAMPTZ NOT NULL,
    references_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 8,
    status TEXT NOT NULL DEFAULT 'pending',
    lease_token TEXT,
    lease_expires_at TIMESTAMPTZ,
    provider_idempotency_key TEXT NOT NULL,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    CONSTRAINT work_job_status_check
        CHECK (status IN ('pending', 'running', 'succeeded', 'failed'))
);

CREATE INDEX IF NOT EXISTS work_job_due_idx
    ON work_job (status, due_at);

CREATE INDEX IF NOT EXISTS work_job_lease_idx
    ON work_job (lease_expires_at)
    WHERE status = 'running';

CREATE TABLE IF NOT EXISTS work_outbox (
    event_id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    schema_version INTEGER NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    aggregate_version INTEGER NOT NULL,
    correlation_id TEXT NOT NULL,
    payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'pending',
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 8,
    lease_token TEXT,
    lease_expires_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT work_outbox_status_check
        CHECK (status IN ('pending', 'publishing', 'published', 'failed'))
);

CREATE INDEX IF NOT EXISTS work_outbox_pending_idx
    ON work_outbox (status, occurred_at);

CREATE INDEX IF NOT EXISTS work_outbox_lease_idx
    ON work_outbox (lease_expires_at)
    WHERE status = 'publishing';

CREATE TABLE IF NOT EXISTS work_subscriber_receipt (
    subscriber_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    aggregate_version INTEGER NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    effect_key TEXT NOT NULL,
    PRIMARY KEY (subscriber_id, event_id)
);

CREATE TABLE IF NOT EXISTS work_local_effect (
    effect_key TEXT PRIMARY KEY,
    subscriber_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    aggregate_version INTEGER NOT NULL,
    effect_type TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS work_projection_state (
    subscriber_id TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    aggregate_version INTEGER NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (subscriber_id, aggregate_type, aggregate_id)
);
