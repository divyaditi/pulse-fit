# Platform Recovery

This runbook distinguishes application rollback from data restore. A rollback
changes application artifacts. A restore changes data state and must be treated
as a coordinated recovery because external systems do not rewind when a
database backup is restored.

## Recovery Modes

| Mode | Use when | Data handling | Required verification |
|---|---|---|---|
| Application rollback | A released API, frontend, mobile, worker, or relay artifact is faulty and data remains trustworthy | Deploy the prior approved artifact and keep the current database | Health checks, route scope, worker loop status, migration compatibility, and no new High/Critical artifact findings |
| Point-in-time data restore | Primary data is corrupt, deleted, or regionally unavailable | Restore an approved backup to the target recovery environment | RTO/RPO timestamps, record counts, jobs, payments, outbox, subscriber receipts, provider effects, broker effects, and replay evidence |
| Regional recovery | The approved region is unavailable beyond the incident threshold | Restore the latest approved regional backup in the approved alternate region after leadership approval | Same as point-in-time restore, plus residency, backup placement, DNS, identity, and provider callback evidence |

Do not use database restore to undo external acceptance. Payment providers,
message brokers, notification providers, identity providers, and member devices
may already have accepted effects that the database backup does not contain.

## Preconditions

- Tool, region, and recovery environment approvals are recorded.
- Recovery owner, communications owner, API owner, worker owner, database owner,
  payments owner, broker owner, and identity owner are assigned.
- Approved RTO and RPO are known for the incident.
- Backup encryption, residency, placement, and restore permissions are verified.
- The mobile compatibility owner confirms restored schema and API behavior stay
  compatible with old mobile clients still in use.

## Restore Procedure

1. Declare the incident, recovery mode, target restore point, approved RTO, and
   approved RPO in UTC.
2. Pause external side effects before restore:
   API writes that call providers, payment webhooks, notification dispatch,
   outbox relay, broker consumers, scheduled jobs, and provider reconciliation
   workers.
3. Preserve evidence from the pre-restore environment:
   database snapshot identifier, current migration version, job counts by
   status, outbox counts by status, subscriber receipt counts, payment records,
   provider idempotency keys, broker accepted event IDs, and provider accepted
   payment or notification IDs.
4. Restore the database to the approved target environment.
5. Start the API in read-only or maintenance mode when available and verify
   `GET /api/health` returns only `{"status":"ok"}`.
6. Compare restored data against pre-restore and provider or broker truth:
   jobs, payments, refunds, outbox events, subscriber receipts, local effects,
   projection state, and deduplication keys.
7. Identify effects accepted externally after the restore point. Reconcile them
   explicitly; do not assume they disappeared because the database was restored.
8. Resume replay with original stable IDs:
   provider idempotency keys for jobs and payment effects, original outbox
   event IDs, original correlation IDs, and existing subscriber IDs.
9. Resume relay and consumers in controlled batches. Confirm duplicates are
   acknowledged without new local effects and stale deliveries are recorded
   without regressing projections.
10. Resume normal API writes, scheduled workers, and provider webhooks only
    after payment totals, job state, outbox state, and broker acknowledgements
    match the recovery decision.

## Verification Evidence

Record all evidence in UTC and attach it to the incident ticket:

- Incident start, write-pause time, backup restore start, restore complete,
  replay start, replay complete, write-resume time, and owner approvals.
- RTO calculation from incident start to restored service acceptance.
- RPO calculation from the selected restore point to the last verified
  externally accepted effect.
- Backup identifier, restore target, database migration version, application
  artifact versions, region, zones, and environment.
- Counts before and after restore for jobs, payments, refunds, outbox events,
  subscriber receipts, local effects, projection state, and deduplication keys.
- Provider reconciliation evidence for payments, refunds, notifications, and
  any accepted but locally missing side effects.
- Broker reconciliation evidence for accepted event IDs, pending deliveries,
  acknowledgements, and replayed event IDs.
- Test evidence that duplicate replay with original IDs produces one committed
  effect and that stale deliveries are acknowledged without projection
  regression.

## Failover Exercise

Run a staging multi-zone failover exercise before production launch and after
material platform changes:

1. Simulate one zone outage without restoring a backup.
2. Verify API health, frontend preview routes, identity sign-in, job claiming,
   outbox relay, and broker delivery continue inside the approved region.
3. Record alert owner, alert time, mitigation time, service acceptance time,
   job backlog peak, outbox backlog peak, and user-visible impact.

Run a staging regional backup restoration exercise before production launch:

1. Restore the latest staging backup to the approved recovery target.
2. Keep side effects, relay, and consumers paused until data comparison
   completes.
3. Compare restored jobs, payments, outbox, subscriber receipts, local effects,
   projection state, and deduplication keys against pre-restore evidence and
   provider or broker accepted effects.
4. Replay with original IDs and confirm duplicate and stale protections.
5. Record whether measured RTO and RPO are within the approved objectives and
   assign follow-up owners for every gap.
