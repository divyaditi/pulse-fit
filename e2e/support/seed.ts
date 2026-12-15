import fs from 'node:fs';
import path from 'node:path';

const seedPath = path.resolve(
  process.cwd(),
  'fixtures',
  'feat-000-foundation.seed.json',
);

export type SeedData = {
  api_cases: Record<string, any>;
  branches: Record<string, any>;
  broker_evidence: Record<string, any>;
  broker_faults: Record<string, any>;
  commands: Record<string, any>;
  credentials: Record<string, any>;
  events: Record<string, any>;
  jobs: Record<string, any>;
  principals: Record<string, any>;
  release_evidence: Record<string, any>;
  replay_evidence: Record<string, any>;
  roster_records: Record<string, any>;
  scenarios: Record<string, Record<string, string[]>>;
  service_boundaries: Record<string, any>;
  staging_failover: Record<string, any>;
  subscriber_effects: Record<string, any>;
};

export function loadSeed(): SeedData {
  return JSON.parse(fs.readFileSync(seedPath, 'utf8')) as SeedData;
}

export function scenarioRecords<T>(
  seed: SeedData,
  facId: string,
  collection: keyof SeedData,
): T[] {
  const ids = seed.scenarios[facId]?.[collection as string] || [];
  const records = seed[collection] as Record<string, T>;
  return ids.map((id) => records[id]);
}
