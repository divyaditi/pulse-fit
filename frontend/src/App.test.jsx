import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import App from './App.jsx';

test('TASK-002 AC-003 signs in with authenticated principal scope', async () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-002
   * acceptance: AC-003
   * verifies: the app shell opens role-appropriate navigation from
   * /v1/auth/me instead of a demo selector or email-derived role.
   */
  window.history.pushState({}, '', '/');
  window.localStorage.clear();
  window.sessionStorage.clear();

  const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      subject: 'staff-desk-1',
      role: 'front_desk',
      name: 'Riley Santos',
    }),
  });

  render(<App />);

  fireEvent.change(screen.getByLabelText('Account token'), {
    target: { value: 'signed-desk-token' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  await waitFor(() => {
    expect(screen.getAllByRole('button', { name: 'Check-in' })[0]).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
  expect(fetchSpy).toHaveBeenCalledWith('/v1/auth/me', {
    headers: {
      Accept: 'application/json',
      Authorization: 'Bearer signed-desk-token',
    },
  });
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

  fetchSpy.mockRestore();
});

test('TASK-004 AC-005 restores a stored member session directly', async () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-004
   * acceptance: AC-005
   * verifies: preview recovery restores authenticated work context from a
   * stored token without route or role selection.
   */
  window.history.pushState({}, '', '/');
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem('pulse-fit.sessionToken', 'stored-member-token');

  const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      subject: 'member-1',
      role: 'member',
      name: 'Maya Ortiz',
    }),
  });

  render(<App />);

  expect(screen.getByRole('button', { name: 'Signing in' })).toBeDisabled();

  await waitFor(() => {
    expect(
      screen.getByRole('heading', { name: 'Member workspace' }),
    ).toBeInTheDocument();
  });
  expect(window.location.pathname).toBe('/member');
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

  fetchSpy.mockRestore();
});

test('TASK-004 AC-005 clears invalid restored work context', async () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-004
   * acceptance: AC-005
   * verifies: failed session restoration removes stale local work tokens and
   * returns to the controlled sign-in recovery point.
   */
  window.history.pushState({}, '', '/');
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem('pulse-fit.sessionToken', 'expired-token');
  window.sessionStorage.setItem('draft', 'stale-work');

  const fetchSpy = jest.spyOn(globalThis, 'fetch').mockRejectedValue(
    new Error('expired'),
  );

  render(<App />);

  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });
  expect(window.localStorage.getItem('pulse-fit.sessionToken')).toBeNull();
  expect(window.sessionStorage.getItem('draft')).toBeNull();

  fetchSpy.mockRestore();
});
