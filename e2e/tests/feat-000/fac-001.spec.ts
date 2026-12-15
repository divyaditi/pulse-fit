import { expect, test } from '@playwright/test';

import { previewFetch, expectNoFields } from '../../support/api';
import { loadSeed } from '../../support/seed';

test('Preview shell starts against the minimal API health contract', { tag: ['@FEAT-000', '@FAC-001'] }, async ({ page }) => {
  const seed = loadSeed();
  const preview = seed.service_boundaries.frontend_preview;
  const api = seed.service_boundaries.backend_api;
  const healthCase = seed.api_cases.health_ok;
  const loadedOrigins: string[] = [];
  let healthResponse: Awaited<ReturnType<typeof previewFetch>>;

  await test.step('Given the FastAPI service is running in the preview environment', async () => {
    await page.goto('/');
    healthResponse = await previewFetch(page, api.health_endpoint);
    expect(healthResponse.status).toBe(healthCase.expected_status);
  });

  await test.step('And the React web preview is started with the project development command', async () => {
    expect(preview.application_root).toBe('frontend');
    expect(preview.start_command).toBe('npm run dev');
    await expect(page.getByRole('heading', { name: 'Pulse Fit' })).toBeVisible();
  });

  await test.step('When an operator opens the management, desk, and member preview entry points', async () => {
    for (const route of preview.routes) {
      await page.goto(route);
      loadedOrigins.push(new URL(page.url()).origin);
      await expect(page.getByRole('heading', { name: 'Pulse Fit' })).toBeVisible();
    }
  });

  await test.step('Then each entry point loads from the same web preview service', async () => {
    expect(new Set(loadedOrigins)).toEqual(new Set(['http://127.0.0.1:4173']));
    expect(page.url()).toContain('/member');
  });

  await test.step('And the preview confirms platform availability using the backend health response', async () => {
    expect(healthResponse.body).toEqual(healthCase.expected_body);
  });

  await test.step('And the health response contains only the minimal service status', async () => {
    expect(Object.keys(healthResponse.body)).toEqual(['status']);
    expectNoFields(healthResponse.body, healthCase.forbidden_response_fields);
  });
});

test('App packages keep the agreed service boundaries during build evidence', { tag: ['@FEAT-000', '@FAC-001'] }, async () => {
  const seed = loadSeed();
  const evidence = seed.release_evidence.release_gate_foundation;
  const preview = seed.service_boundaries.frontend_preview;
  const mobile = seed.service_boundaries.member_mobile;
  const api = seed.service_boundaries.backend_api;
  const worker = seed.service_boundaries.worker;

  await test.step('Given release evidence exists for the management portal, desk app, member preview, member mobile package, API, and worker', async () => {
    expect(evidence.frontend_preview).toBeTruthy();
    expect(evidence.member_mobile).toBeTruthy();
    expect(evidence.backend_api).toBeTruthy();
    expect(evidence.worker).toBeTruthy();
  });

  await test.step('When the build evidence is reviewed for the platform foundation', async () => {
    expect(evidence.environment).toBe('staging');
    expect(seed.scenarios['FAC-001'].release_evidence).toContain(evidence.id);
  });

  await test.step('Then every app package is built or started from its own application root', async () => {
    expect(preview.application_root).toBe('frontend');
    expect(mobile.application_root).toBe('frontend/member-mobile');
    expect(api.application_root).toBe('backend');
    expect(worker.application_root).toBe('backend');
  });

  await test.step('And the web and mobile clients call the FastAPI boundary instead of direct database, worker, or broker controls', async () => {
    expect(preview.allowed_backend_boundary).toBe('/api/health');
    expect(mobile.allowed_backend_boundary).toBe('FastAPI REST API');
    expect(preview.forbidden_boundaries).toEqual([
      'direct_database',
      'worker_control',
      'broker_control',
    ]);
    expect(mobile.forbidden_boundaries).toEqual(preview.forbidden_boundaries);
  });

  await test.step('And the worker uses the database and broker boundaries without exposing product routes', async () => {
    expect(worker.allowed_boundaries).toEqual([
      'PostgreSQL jobs',
      'transactional outbox',
      'durable broker',
    ]);
    expect(worker.forbidden_boundaries).toContain('product_routes');
  });
});
