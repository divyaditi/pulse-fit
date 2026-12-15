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
