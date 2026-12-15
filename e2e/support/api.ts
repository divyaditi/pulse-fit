import { expect, type Page } from '@playwright/test';

export type FetchResult = {
  status: number;
  body: any;
  headers: Record<string, string>;
};

export async function previewFetch(
  page: Page,
  path: string,
  token?: string,
): Promise<FetchResult> {
  return page.evaluate(
    async ({ requestPath, bearerToken }) => {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }

      const response = await fetch(requestPath, { headers });
      const text = await response.text();
      let body: any = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        body = text;
      }

      return {
        status: response.status,
        body,
        headers: Object.fromEntries(response.headers.entries()),
      };
    },
    { requestPath: path, bearerToken: token },
  );
}

export function expectNoFields(
  body: Record<string, unknown>,
  forbiddenFields: string[],
): void {
  for (const field of forbiddenFields) {
    expect(body).not.toHaveProperty(field);
  }
}

export function expectOnlyRosterScope(
  body: any,
  expectedScope: { branch_id: string; record_ids: string[] },
): void {
  const records = Array.isArray(body?.roster) ? body.roster : body?.records;
  expect(Array.isArray(records)).toBe(true);
  expect(records.map((record: any) => record.id).sort()).toEqual(
    [...expectedScope.record_ids].sort(),
  );
  for (const record of records) {
    expect(record.branch_id).toBe(expectedScope.branch_id);
  }
}
