import { useEffect, useId, useRef, useState } from 'react';
import {
  LogIn,
  LogOut,
  Moon,
  SunMedium,
  UserRound,
  X,
} from 'lucide-react';

import { roleLabels } from '../api/client.js';
import {
  getAuthorizedNav,
  getHomePath,
  getRouteForPath,
} from '../routes.jsx';
import { Button, ErrorState, LoadingState, UnauthorizedState } from './Primitives.jsx';

function useTheme() {
  const [theme, setTheme] = useState(() => (
    window.localStorage.getItem('pulse-fit.theme') || 'light'
  ));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('pulse-fit.theme', theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => (current === 'light' ? 'dark' : 'light'));
  }

  return { theme, toggleTheme };
}

function SignInPanel({ isRestoringSession, onSignIn }) {
  const tokenId = useId();
  const [accessToken, setAccessToken] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!accessToken.trim()) {
      setError('Enter an authenticated account token.');
      return;
    }

    setError('');
    setPending(true);
    try {
      await onSignIn(accessToken);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="signin-layout" id="main-content">
      <section className="signin-hero" aria-labelledby="signin-title">
        <p className="eyebrow">Gym Management</p>
        <h1 id="signin-title">Pulse Fit</h1>
        <p>
          Sign in with an authorized staff or member account to open the
          matching workspace.
        </p>
      </section>
      <section className="surface-panel signin-panel" aria-label="Sign in">
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor={tokenId}>Account token</label>
          <input
            autoComplete="off"
            id={tokenId}
            onChange={(event) => setAccessToken(event.target.value)}
            placeholder="Paste authenticated account token"
            type="password"
            value={accessToken}
          />
          {error ? (
            <p className="field-error" role="alert">
              {error}
            </p>
          ) : null}
          <Button disabled={pending || isRestoringSession} icon={LogIn} type="submit">
            {pending || isRestoringSession ? 'Signing in' : 'Sign in'}
          </Button>
        </form>
      </section>
      <div className="sr-only" aria-live="polite">
        {pending || isRestoringSession ? 'Sign-in is pending.' : ''}
      </div>
    </main>
  );
}

function AccountDialog({ onClose, onSignOut, session }) {
  const closeRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    closeRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const focusable = dialogRef.current?.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const items = Array.from(focusable || []);

      if (items.length === 0) {
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation">
      <section
        aria-labelledby="account-title"
        aria-modal="true"
        className="dialog"
        ref={dialogRef}
        role="dialog"
      >
        <div className="dialog-header">
          <div>
            <p className="eyebrow">Session</p>
            <h2 id="account-title">{session.user.name}</h2>
          </div>
          <button
            aria-label="Close account dialog"
            className="icon-button"
            onClick={onClose}
            ref={closeRef}
            title="Close account dialog"
            type="button"
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <dl className="account-list">
          <div>
            <dt>Email</dt>
            <dd>{session.user.email}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{roleLabels[session.user.role]}</dd>
          </div>
        </dl>
        <div className="dialog-actions">
          <Button icon={LogOut} onClick={onSignOut} variant="outline">
            Sign out
          </Button>
        </div>
      </section>
    </div>
  );
}

function Navigation({ currentPath, items, onNavigate }) {
  return (
    <nav aria-label="Primary workspace" className="workspace-nav">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = currentPath === item.path;

        return (
          <button
            aria-current={isActive ? 'page' : undefined}
            className={isActive ? 'nav-item active' : 'nav-item'}
            key={item.path}
            onClick={() => onNavigate(item.path)}
            type="button"
          >
            <Icon aria-hidden="true" size={18} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function Shell({
  currentPath,
  isRestoringSession = false,
  onNavigate,
  onSignIn,
  onSignOut,
  session,
}) {
  const { theme, toggleTheme } = useTheme();
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  if (!session) {
    return (
      <SignInPanel
        isRestoringSession={isRestoringSession}
        onSignIn={onSignIn}
      />
    );
  }

  const authorizedNav = getAuthorizedNav(session.user.role);
  const authorizedPaths = authorizedNav.map((item) => item.path);
  const homePath = getHomePath(session.user.role);
  const routePath = currentPath === '/' ? homePath : currentPath;
  const RouteComponent = getRouteForPath(routePath);
  const isAuthorized = authorizedPaths.includes(routePath);

  function handleNavigate(nextPath) {
    setIsLoading(true);
    onNavigate(nextPath);
    window.setTimeout(() => {
      setIsLoading(false);
    }, 80);
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="nav-rail" aria-label="Pulse Fit workspace">
        <div className="brand-lockup">
          <span aria-hidden="true" className="brand-mark">PF</span>
          <div>
            <p>Pulse Fit</p>
            <span>{roleLabels[session.user.role]}</span>
          </div>
        </div>
        <Navigation
          currentPath={routePath}
          items={authorizedNav}
          onNavigate={handleNavigate}
        />
      </aside>
      <div className="shell-main">
        <header className="topbar">
          <div>
            <p className="eyebrow">Gym Management</p>
            <h1>{roleLabels[session.user.role]} workspace</h1>
          </div>
          <div className="topbar-actions">
            <button
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="icon-button"
              onClick={toggleTheme}
              title="Toggle theme"
              type="button"
            >
              {theme === 'light' ? (
                <Moon aria-hidden="true" size={20} />
              ) : (
                <SunMedium aria-hidden="true" size={20} />
              )}
            </button>
            <button
              className="account-button"
              onClick={() => setIsAccountOpen(true)}
              type="button"
            >
              <UserRound aria-hidden="true" size={18} />
              <span>{session.user.name}</span>
            </button>
          </div>
        </header>
        <div className="mobile-nav-wrap">
          <Navigation
            currentPath={routePath}
            items={authorizedNav}
            onNavigate={handleNavigate}
          />
        </div>
        <main className="content" id="main-content" tabIndex="-1">
          {isLoading ? <LoadingState /> : null}
          {!isLoading && isAuthorized && RouteComponent ? <RouteComponent /> : null}
          {!isLoading && !isAuthorized ? (
            <UnauthorizedState onReturn={() => handleNavigate(homePath)} />
          ) : null}
          {!isLoading && isAuthorized && !RouteComponent ? (
            <ErrorState
              message="This workspace route is not available yet."
              onRetry={() => handleNavigate(homePath)}
            />
          ) : null}
        </main>
      </div>
      {isAccountOpen ? (
        <AccountDialog
          onClose={() => setIsAccountOpen(false)}
          onSignOut={() => {
            setIsAccountOpen(false);
            onSignOut();
          }}
          session={session}
        />
      ) : null}
    </div>
  );
}
