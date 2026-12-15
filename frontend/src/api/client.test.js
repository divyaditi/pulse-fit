import {
  apiRoutes,
  createSession,
  getHealth,
  normalizePrincipal,
  roles,
} from './client.js';

test('TASK-002 AC-003 normalizes roles only from authenticated principals', () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-002
   * acceptance: AC-003
   * verifies: shell roles come from the backend current-principal response,
   * not from a client-side email alias or persona selector.
   */
  expect(normalizePrincipal({
    subject: 'staff-1',
    role: 'front_desk',
    name: 'Riley Santos',
  })).toEqual({
    id: 'staff-1',
    role: roles.desk,
    name: 'Riley Santos',
    email: '',
  });

  expect(normalizePrincipal({
    subject: 'staff@example.com',
  })).toBeNull();
});

test('TASK-002 AC-003 creates sessions from /v1/auth/me principal scope', async () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-002
   * acceptance: AC-003
   * verifies: sign-in uses an authenticated token against /v1/auth/me and
   * stores the returned role scope without creating a fabricated token.
   */
  const fetcher = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      subject: 'staff-2',
      role: 'branch_manager',
      name: 'Mara Chen',
    }),
  });

  const session = await createSession(' signed-token ', fetcher);

  expect(fetcher).toHaveBeenCalledWith(apiRoutes.currentPrincipal, {
    headers: {
      Accept: 'application/json',
      Authorization: 'Bearer signed-token',
    },
  });
  expect(session.user.role).toBe(roles.management);
  expect(session.token).toBe('signed-token');
});

test('getHealth reports unavailable API responses', async () => {
  const fetcher = jest.fn().mockResolvedValue({ ok: false });

  await expect(getHealth(fetcher)).rejects.toThrow('Pulse Fit API is unavailable.');
});
