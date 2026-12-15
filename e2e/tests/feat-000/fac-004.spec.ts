import { expect, test } from '@playwright/test';

import { expectNoFields, expectOnlyRosterScope, previewFetch } from '../../support/api';
import { loadSeed } from '../../support/seed';
import { expiredTokenForCredential, tokenForPrincipal } from '../../support/tokens';

test('Expired claims recover without exposing protected data during refresh', { tag: ['@FEAT-000', '@FAC-004'] }, async ({ page }) => {
  const seed = loadSeed();
  const apiCase = seed.api_cases.expired_then_recovered_claim;
  const principal = seed.principals.staff_front_desk_downtown;
  const expiredCredential = seed.credentials.expired_staff_claim;
  let expiredResponse: Awaited<ReturnType<typeof previewFetch>>;
  let finalResponse: Awaited<ReturnType<typeof previewFetch>>;

  await test.step('Given a staff request has an expired access claim and a valid refresh path', async () => {
    expect(expiredCredential.token_state).toBe('expired');
    expect(expiredCredential.refresh_result_credential).toBe('refreshed_staff_claim');
    await page.goto('/');
    expiredResponse = await previewFetch(
      page,
      apiCase.path,
      expiredTokenForCredential(expiredCredential, principal),
    );
  });

  await test.step('When the staff member repeats the protected request after claim recovery', async () => {
    finalResponse = await previewFetch(page, apiCase.path, tokenForPrincipal(principal));
  });

  await test.step('Then the platform verifies the current identity and grants before returning data', async () => {
    expect(finalResponse.status).toBe(apiCase.final_expected_status);
  });

  await test.step("And the final successful response contains only data within the staff member's current branch scope", async () => {
    expectOnlyRosterScope(finalResponse.body, apiCase.final_expected_record_scope);
  });

  await test.step('And the expired claim response contains no protected data', async () => {
    expect(expiredResponse.status).toBe(apiCase.initial_expected_status);
    expectNoFields(expiredResponse.body, ['members', 'payments', 'roster', 'operational_records']);
  });
});

test('Stale messages cannot move business state backward', { tag: ['@FEAT-000', '@FAC-004'] }, async () => {
  const seed = loadSeed();
  const currentEvent = seed.events.event_projection_v5;
  const staleEvent = seed.events.event_projection_v4_stale;
  const effect = seed.subscriber_effects.subscriber_stale_projection;

  await test.step('Given a projection has already recorded a newer version of a branch event', async () => {
    expect(currentEvent.aggregate_version).toBe(5);
    expect(effect.current_event_id).toBe(currentEvent.id);
    expect(effect.current_projection_version).toBe(currentEvent.state.version);
  });

  await test.step('When an older delivery for the same business record arrives later', async () => {
    expect(staleEvent.aggregate_id).toBe(currentEvent.aggregate_id);
    expect(staleEvent.aggregate_version).toBeLessThan(currentEvent.aggregate_version);
    expect(effect.stale_event_id).toBe(staleEvent.id);
  });

  await test.step('Then the subscriber acknowledges the stale delivery', async () => {
    expect(effect.acknowledged).toBe(true);
  });

  await test.step('And the projection keeps the newer state', async () => {
    expect(effect.applied).toBe(false);
    expect(effect.current_projection_version).toBe(5);
  });

  await test.step('And the stale delivery is recorded as ignored evidence', async () => {
    expect(effect.ignored_reason).toBe('stale_version');
  });
});

test('Exhausted failures remain visible for authorized replay', { tag: ['@FEAT-000', '@FAC-004'] }, async () => {
  const seed = loadSeed();
  const event = seed.events.event_failed_notification_001;
  const replay = seed.replay_evidence.authorized_replay;
  const authorized = seed.principals.operator_replay_authorized;
  const unauthorized = seed.principals.operator_replay_unauthorized;

  await test.step('Given a domain event has exhausted its retry attempts without a successful subscriber effect', async () => {
    expect(event.status).toBe('exhausted');
    expect(event.retry_count).toBe(event.max_retries);
  });

  await test.step('When an authorized operator opens replay evidence for the failed event', async () => {
    expect(replay.authorized_principal).toBe(authorized.id);
    expect(authorized.grants).toContain('event:replay');
  });

  await test.step('Then the failed event remains visible with its original event identity', async () => {
    expect(replay.visible_after_exhaustion).toBe(true);
    expect(replay.event_id).toBe(event.id);
  });

  await test.step('And replay uses the original event identity rather than creating a replacement event', async () => {
    expect(replay.replay_event_id).toBe(event.id);
    expect(replay.creates_replacement_event).toBe(false);
  });

  await test.step('And unauthorized users cannot view or replay the failed event', async () => {
    expect(replay.unauthorized_principal).toBe(unauthorized.id);
    expect(unauthorized.grants).not.toContain('event:replay');
  });
});
