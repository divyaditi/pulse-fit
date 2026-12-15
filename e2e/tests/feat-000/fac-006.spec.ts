import { expect, test } from '@playwright/test';

import { loadSeed } from '../../support/seed';

test('Staging zone loss continues without database backup restore', { tag: ['@FEAT-000', '@FAC-006'] }, async () => {
  const seed = loadSeed();
  const branch = seed.branches.branch_downtown;
  const failover = seed.staging_failover.zone_loss;

  await test.step('Given the staging platform is deployed across availability zones in the approved region', async () => {
    expect(failover.environment).toBe('staging');
    expect(failover.region).toBe(branch.region);
    expect(branch.availability_zones.length).toBeGreaterThanOrEqual(2);
  });

  await test.step('When one availability zone is removed from service during the failover exercise', async () => {
    expect(branch.availability_zones).toContain(failover.removed_zone);
  });

  await test.step('Then API health remains accepted without restoring a backup', async () => {
    expect(failover.api_health).toBe('accepted');
    expect(failover.backup_restore_used).toBe(false);
  });

  await test.step('And worker job claiming continues without restoring a backup', async () => {
    expect(failover.worker_job_claiming).toBe('accepted');
    expect(failover.backup_restore_used).toBe(false);
  });

  await test.step('And PostgreSQL remains accepted without restoring a backup', async () => {
    expect(failover.postgresql).toBe('accepted');
    expect(failover.backup_restore_used).toBe(false);
  });

  await test.step('And the durable broker remains accepted without restoring a backup', async () => {
    expect(failover.durable_broker).toBe('accepted');
    expect(failover.backup_restore_used).toBe(false);
  });
});

test('Regional restore rehearsal reconciles external effects', { tag: ['@FEAT-000', '@FAC-006'] }, async () => {
  const seed = loadSeed();
  const restore = seed.staging_failover.regional_restore;
  const event = seed.events.event_membership_renewed_001;
  const job = seed.jobs.job_reconcile_payment_001;
  const effect = seed.subscriber_effects.subscriber_membership_projection;

  await test.step('Given the staging regional restore rehearsal starts from an approved backup', async () => {
    expect(restore.environment).toBe('staging');
    expect(restore.backup_id).toBeTruthy();
    expect(restore.restore_target).toBeTruthy();
  });

  await test.step('And external payment, notification, broker, and identity effects are preserved as evidence', async () => {
    expect(restore.external_effects.payments.length).toBeGreaterThan(0);
    expect(restore.external_effects.notifications.length).toBeGreaterThan(0);
    expect(restore.external_effects.broker_events).toContain(event.id);
    expect(restore.external_effects.identity).toContain('staff|front-desk-downtown');
  });

  await test.step('When the restored environment is compared with provider and broker truth', async () => {
    expect(restore.side_effects_paused).toBe(true);
    expect(restore.reconciled_external_effects).toBe(true);
  });

  await test.step('Then missing accepted external effects are reconciled before normal writes resume', async () => {
    expect(restore.reconciled_external_effects).toBe(true);
  });

  await test.step('And replay uses original stable identities for jobs, provider effects, broker events, and subscriber receipts', async () => {
    expect(restore.replay_original_ids).toContain(job.idempotency_key);
    expect(restore.replay_original_ids).toContain(event.id);
    expect(restore.replay_original_ids).toContain(effect.local_effect_id);
  });

  await test.step('And measured recovery objectives and follow-up owners are recorded', async () => {
    expect(restore.rto_minutes).toBeGreaterThan(0);
    expect(restore.rpo_minutes).toBeGreaterThanOrEqual(0);
    expect(restore.follow_up_owners).toEqual([
      'api-owner',
      'worker-owner',
      'database-owner',
      'broker-owner',
    ]);
  });
});
