import { fireEvent, render, screen, within } from '@testing-library/react';

import { roles } from '../api/client.js';
import { Shell } from './Shell.jsx';

const baseSession = Object.freeze({
  token: 'signed-test-token',
  issuedAt: '2026-12-15T00:00:00.000Z',
  user: {
    id: 'front-desk',
    role: roles.desk,
    name: 'Riley Santos',
    email: 'riley.santos@pulsefit.example',
  },
});

test('TASK-002 AC-003 shows only navigation authorized by the authenticated role', () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-002
   * acceptance: AC-003
   * verifies: authenticated front-desk sessions see Check-in scope only,
   * without a role or persona selector.
   */
  render(
    <Shell
      currentPath="/desk"
      onNavigate={jest.fn()}
      onSignIn={jest.fn()}
      onSignOut={jest.fn()}
      session={baseSession}
    />,
  );

  const desktopNav = screen.getAllByRole('navigation', {
    name: 'Primary workspace',
  })[0];

  expect(within(desktopNav).getByRole('button', { name: 'Check-in' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(screen.queryByRole('button', { name: 'Branch operations' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Diagnostics' })).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

test('TASK-002 AC-003 blocks unauthorized routes for the authenticated role', () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-002
   * acceptance: AC-003
   * verifies: protected content is replaced by an unauthorized state when
   * the current path is outside the authenticated role scope.
   */
  const navigate = jest.fn();

  render(
    <Shell
      currentPath="/portal"
      onNavigate={navigate}
      onSignIn={jest.fn()}
      onSignOut={jest.fn()}
      session={baseSession}
    />,
  );

  expect(screen.getByRole('heading', { name: 'Unauthorized' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Return to my workspace' }));
  expect(navigate).toHaveBeenCalledWith('/desk');
});
