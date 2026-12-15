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

test('TASK-004 AC-005 restores preview shell without exposing route selectors', () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-004
   * acceptance: AC-005
   * verifies: restored member preview sessions enter their authorized
   * workspace directly and do not expose cross-app role selection controls.
   */
  const memberSession = {
    ...baseSession,
    user: {
      id: 'member-1',
      role: roles.member,
      name: 'Maya Ortiz',
      email: 'maya.ortiz@pulsefit.example',
    },
  };

  render(
    <Shell
      currentPath="/"
      isRestoringSession={false}
      onNavigate={jest.fn()}
      onSignIn={jest.fn()}
      onSignOut={jest.fn()}
      session={memberSession}
    />,
  );

  const desktopNav = screen.getAllByRole('navigation', {
    name: 'Primary workspace',
  })[0];

  expect(
    screen.getByRole('heading', { name: 'Member workspace' }),
  ).toBeInTheDocument();
  expect(
    within(desktopNav).getByRole('button', { name: 'My membership' }),
  ).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('heading', { name: 'My membership' })).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Check-in' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

test('TASK-004 AC-005 preserves work-restoration guardrails while signing in', () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-004
   * acceptance: AC-005
   * verifies: session restoration keeps sign-in disabled, preserves a
   * non-secret token input, and announces the pending state.
   */
  render(
    <Shell
      currentPath="/"
      isRestoringSession
      onNavigate={jest.fn()}
      onSignIn={jest.fn()}
      onSignOut={jest.fn()}
      session={null}
    />,
  );

  expect(
    screen.getByLabelText('Account token'),
  ).toHaveAttribute('type', 'password');
  expect(screen.getByRole('button', { name: 'Signing in' })).toBeDisabled();
  expect(screen.getByText('Sign-in is pending.')).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

test('TASK-004 AC-005 reports sign-in validation and provider failures', async () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-004
   * acceptance: AC-005
   * verifies: preview shell recovery keeps invalid or rejected sign-in
   * attempts inside the controlled authentication boundary.
   */
  const signIn = jest.fn().mockRejectedValue(new Error('Token rejected'));

  render(
    <Shell
      currentPath="/"
      onNavigate={jest.fn()}
      onSignIn={signIn}
      onSignOut={jest.fn()}
      session={null}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Enter an authenticated account token.',
  );

  fireEvent.change(screen.getByLabelText('Account token'), {
    target: { value: 'bad-token' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Token rejected');
  expect(signIn).toHaveBeenCalledWith('bad-token');
});

test('TASK-004 AC-005 renders each authorized recovery route preview', () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-004
   * acceptance: AC-005
   * verifies: restored sessions enter only their server-authorized route
   * preview across management, developer, trainer, and member roles.
   */
  const cases = [
    [roles.management, '/portal', 'Branch operations'],
    [roles.developer, '/diagnostics', 'Diagnostics'],
    [roles.trainer, '/schedules', 'Schedules'],
    [roles.member, '/member', 'My membership'],
  ];

  cases.forEach(([role, currentPath, heading]) => {
    const { unmount } = render(
      <Shell
        currentPath={currentPath}
        onNavigate={jest.fn()}
        onSignIn={jest.fn()}
        onSignOut={jest.fn()}
        session={{
          ...baseSession,
          user: {
            ...baseSession.user,
            role,
          },
        }}
      />,
    );

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    unmount();
  });
});

test('TASK-004 AC-005 keeps account, theme, and sign-out recovery local', () => {
  /**
   * feature_id: 49f92a02576a4ac3a46f639e10204fcb
   * task_id: TASK-004
   * acceptance: AC-005
   * verifies: restored shells keep account controls local, support explicit
   * sign-out, and do not expose cross-role selectors.
   */
  const signOut = jest.fn();

  render(
    <Shell
      currentPath="/desk"
      onNavigate={jest.fn()}
      onSignIn={jest.fn()}
      onSignOut={signOut}
      session={baseSession}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: /Switch to dark theme/u }));
  expect(document.documentElement.dataset.theme).toBe('dark');
  fireEvent.click(screen.getByRole('button', { name: 'Riley Santos' }));
  expect(screen.getByRole('dialog', { name: 'Riley Santos' })).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Riley Santos' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(signOut).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
