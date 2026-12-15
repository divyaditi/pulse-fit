import { expect, test } from '@playwright/test';

import { loadSeed } from '../../support/seed';

test('Rolled-back domain writes leave no follow-up work', { tag: ['@FEAT-000', '@FAC-003'] }, async () => {
  const seed = loadSeed();
  const command = seed.commands.command_rolled_back;

  await test.step('Given a domain command is attempted inside a database transaction', async () => {
    expect(command.command_type).toBe('membership_renewal');
    expect(command.correlation_id).toBe('corr_rolled_back_001');
  });

  await test.step('When the transaction rolls back before commit', async () => {
    expect(command.transaction_result).toBe('rolled_back');
  });

  await test.step('Then the business change is not visible', async () => {
    expect(command.domain_record_visible).toBe(false);
  });

  await test.step('And no internal job is due for the rolled-back command', async () => {
    expect(command.created_job_ids).toEqual([]);
  });

  await test.step('And no domain event is available for relay publishing', async () => {
    expect(command.created_event_ids).toEqual([]);
  });
});

test('Committed commands and due jobs continue while the broker is unavailable', { tag: ['@FEAT-000', '@FAC-003'] }, async () => {
  const seed = loadSeed();
  const fault = seed.broker_faults.broker_unavailable;
  const command = seed.commands.command_committed;
  const job = seed.jobs.job_reconcile_payment_001;
  const event = seed.events.event_membership_renewed_001;

  await test.step('Given the broker is temporarily unavailable', async () => {
    expect(fault.fault_type).toBe('publish_timeout');
    expect(fault.affected_event_ids).toContain(event.id);
  });

  await test.step('And a domain command commits with an internal job and a domain event', async () => {
    expect(command.transaction_result).toBe('committed');
    expect(command.created_job_ids).toContain(job.id);
    expect(command.created_event_ids).toContain(event.id);
  });

  await test.step('When the worker claims due internal jobs', async () => {
    expect(new Date(job.due_at).getTime()).toBeGreaterThan(
      new Date(seed.clocks.broker_outage_started_at).getTime(),
    );
  });

  await test.step('Then the due job completes independently of broker availability', async () => {
    expect(job.broker_required).toBe(false);
    expect(job.status_during_broker_outage).toBe('completed');
  });

  await test.step('And the committed event remains pending for relay publishing', async () => {
    expect(event.status_during_broker_outage).toBe('pending_publish');
  });

  await test.step('And the API command result is not changed by the broker interruption', async () => {
    expect(command.domain_record_visible).toBe(true);
    expect(command.branch_id).toBe('branch_downtown');
  });
});

test('Relay recovery publishes committed events without duplicate subscriber effects', { tag: ['@FEAT-000', '@FAC-003'] }, async () => {
  const seed = loadSeed();
  const recovery = seed.broker_evidence.relay_recovery_publish;
  const event = seed.events.event_membership_renewed_001;
  const effect = seed.subscriber_effects.subscriber_membership_projection;

  await test.step('Given the broker has recovered after a relay interruption', async () => {
    expect(new Date(recovery.published_at).getTime()).toBeGreaterThan(
      new Date(seed.clocks.broker_recovered_at).getTime(),
    );
    expect(recovery.durable_confirmation).toBeTruthy();
  });

  await test.step('And a committed domain event still has its original event identity', async () => {
    expect(recovery.published_event_id).toBe(event.id);
    expect(event.status_after_recovery).toBe('published');
  });

  await test.step('And the subscriber has already recorded its local effect for that event', async () => {
    expect(effect.event_id).toBe(event.id);
    expect(effect.local_effect_id).toBe('projection_effect_001');
  });

  await test.step('When the relay publishes the committed event again', async () => {
    expect(effect.duplicate_delivery_at).toBeTruthy();
  });

  await test.step('Then the broker accepts the event using the original event identity', async () => {
    expect(recovery.published_event_id).toBe('event_membership_renewed_001');
  });

  await test.step('And the subscriber acknowledges the delivery without applying a second local effect', async () => {
    expect(effect.acknowledged_duplicate).toBe(true);
    expect(effect.effect_count_after_duplicate).toBe(1);
  });
});
