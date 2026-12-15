import { expect, test } from '@playwright/test';

import { expectNoFields, expectOnlyRosterScope, previewFetch } from '../../support/api';
import { loadSeed } from '../../support/seed';
import { tokenForPrincipal } from '../../support/tokens';

test('In-scope authenticated branch staff receive protected data', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page }) => {
  const seed = loadSeed();
  const apiCase = seed.api_cases.roster_in_scope;
  const principal = seed.principals.staff_front_desk_downtown;
  let response: Awaited<ReturnType<typeof previewFetch>>;

  await test.step('Given a front-desk staff member has a valid staff identity, required grants, and assignment to the Downtown branch', async () => {
    expect(principal.identity_type).toBe('staff');
    expect(principal.grants).toContain('roster:read');
    expect(principal.branch_ids).toContain('branch_downtown');
    expect(principal.token_state).toBe('valid');
    await page.goto('/');
  });

  await test.step('When the staff member requests a protected Downtown branch roster', async () => {
    response = await previewFetch(page, apiCase.path, tokenForPrincipal(principal));
  });

  await test.step('Then the request succeeds', async () => {
    expect(response.status).toBe(apiCase.expected_status);
  });

  await test.step("And the response includes only roster data within the staff member's branch scope", async () => {
    expectOnlyRosterScope(response.body, apiCase.expected_record_scope);
  });
});

test('Missing credentials do not expose protected data', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page }) => {
  const seed = loadSeed();
  const apiCase = seed.api_cases.roster_missing_credential;
  let response: Awaited<ReturnType<typeof previewFetch>>;

  await test.step('Given a request has no platform credential', async () => {
    expect(seed.credentials.missing.token_state).toBe('absent');
    await page.goto('/');
  });

  await test.step('When the request asks for a protected Downtown branch roster', async () => {
    response = await previewFetch(page, apiCase.path);
  });

  await test.step('Then the platform rejects the request as unauthenticated', async () => {
    expect(response.status).toBe(apiCase.expected_status);
    expect(response.body).toMatchObject(apiCase.expected_body);
  });

  await test.step('And the response contains no member, payment, roster, or operational records', async () => {
    expectNoFields(response.body, apiCase.forbidden_response_fields);
  });
});

test('Invalid credentials do not expose protected data', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page }) => {
  const seed = loadSeed();
  const apiCase = seed.api_cases.roster_invalid_credential;
  let response: Awaited<ReturnType<typeof previewFetch>>;

  await test.step('Given a request presents a credential that cannot be verified by the platform', async () => {
    expect(seed.credentials.invalid_signature.token_state).toBe('invalid_signature');
    await page.goto('/');
  });

  await test.step('When the request asks for a protected Downtown branch roster', async () => {
    response = await previewFetch(page, apiCase.path, 'invalid');
  });

  await test.step('Then the platform rejects the request as unauthenticated', async () => {
    expect(response.status).toBe(apiCase.expected_status);
    expect(response.body).toMatchObject(apiCase.expected_body);
  });

  await test.step('And the response contains no member, payment, roster, or operational records', async () => {
    expectNoFields(response.body, apiCase.forbidden_response_fields);
  });
});

test('Out-of-scope grants do not expose protected data', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page }) => {
  const seed = loadSeed();
  const apiCase = seed.api_cases.roster_out_of_scope;
  const principal = seed.principals.trainer_uptown;
  let response: Awaited<ReturnType<typeof previewFetch>>;

  await test.step('Given a trainer has a valid staff identity and grants limited to the Uptown branch', async () => {
    expect(principal.identity_type).toBe('staff');
    expect(principal.grants).toContain('roster:read');
    expect(principal.branch_ids).toEqual(['branch_uptown']);
    await page.goto('/');
  });

  await test.step('When the trainer requests a protected Downtown branch roster', async () => {
    response = await previewFetch(page, apiCase.path, tokenForPrincipal(principal));
  });

  await test.step('Then the platform rejects the request as out of scope', async () => {
    expect(response.status).toBe(apiCase.expected_status);
    expect(response.body).toMatchObject(apiCase.expected_body);
  });

  await test.step('And the response contains no member, payment, roster, or operational records', async () => {
    expectNoFields(response.body, apiCase.forbidden_response_fields);
  });
});

test('Valid identity without the required grant does not expose protected data', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page }) => {
  const seed = loadSeed();
  const apiCase = seed.api_cases.roster_missing_grant;
  const principal = seed.principals.member_standard;
  let response: Awaited<ReturnType<typeof previewFetch>>;

  await test.step('Given a member has a valid member identity but no staff roster grant', async () => {
    expect(principal.identity_type).toBe('member');
    expect(principal.grants).not.toContain('roster:read');
    expect(principal.token_state).toBe('valid');
    await page.goto('/');
  });

  await test.step('When the member requests a protected branch roster', async () => {
    response = await previewFetch(page, apiCase.path, tokenForPrincipal(principal));
  });

  await test.step('Then the platform rejects the request as forbidden', async () => {
    expect(response.status).toBe(apiCase.expected_status);
    expect(response.body).toMatchObject(apiCase.expected_body);
  });

  await test.step('And the response contains no member, payment, roster, or operational records', async () => {
    expectNoFields(response.body, apiCase.forbidden_response_fields);
  });
});
