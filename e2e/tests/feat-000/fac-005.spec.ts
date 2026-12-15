import { expect, test } from '@playwright/test';

import { loadSeed } from '../../support/seed';

test('Release evidence satisfies quality, coverage, SBOM, and security gates', { tag: ['@FEAT-000', '@FAC-005'] }, async () => {
  const seed = loadSeed();
  const evidence = seed.release_evidence.release_gate_foundation;

  await test.step('Given release evidence has been collected for the frontend apps, backend API, worker, and member mobile package', async () => {
    expect(evidence.frontend_preview).toBeTruthy();
    expect(evidence.member_mobile).toBeTruthy();
    expect(evidence.backend_api).toBeTruthy();
    expect(evidence.worker).toBeTruthy();
  });

  await test.step('When the release gate is reviewed', async () => {
    expect(evidence.environment).toBe('staging');
    expect(seed.scenarios['FAC-005'].release_evidence).toContain(evidence.id);
  });

  await test.step('Then all required builds, lint checks, type checks, and tests have passed', async () => {
    expect(evidence.frontend_preview).toMatchObject({
      build: 'passed',
      lint: 'passed',
      type_check: 'passed',
      tests: 'passed',
    });
    expect(evidence.member_mobile).toMatchObject({
      build_or_start: 'passed',
      lint: 'passed',
      type_check: 'passed',
      tests: 'passed',
    });
    expect(evidence.backend_api).toMatchObject({
      build_or_start: 'passed',
      lint: 'passed',
      type_check: 'passed',
      tests: 'passed',
    });
    expect(evidence.worker).toMatchObject({
      build_or_start: 'passed',
      lint: 'passed',
      type_check: 'passed',
      tests: 'passed',
    });
  });

  await test.step('And backend line coverage is at least eighty percent', async () => {
    expect(evidence.backend_api.line_coverage_percent).toBeGreaterThanOrEqual(80);
  });

  await test.step('And an SBOM is present for each deployable artifact', async () => {
    expect(evidence.frontend_preview.sbom).toBeTruthy();
    expect(evidence.member_mobile.sbom).toBeTruthy();
    expect(evidence.backend_api.sbom).toBeTruthy();
    expect(evidence.worker.sbom).toBeTruthy();
  });

  await test.step('And no unresolved High or Critical dependency or artifact finding remains', async () => {
    expect(evidence.security_findings.unresolved_high).toBe(0);
    expect(evidence.security_findings.unresolved_critical).toBe(0);
  });
});
