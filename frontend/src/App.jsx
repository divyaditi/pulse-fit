import { useEffect, useState } from 'react';

import { createSession } from './api/client.js';
import { getHomePath } from './routes.jsx';
import { Shell } from './ui/Shell.jsx';

const sessionTokenStorageKey = 'pulse-fit.sessionToken';

export default function App() {
  const [session, setSession] = useState(null);
  const [path, setPath] = useState(() => window.location.pathname || '/');
  const [isRestoringSession, setIsRestoringSession] = useState(true);

  useEffect(() => {
    const handlePopState = () => {
      setPath(window.location.pathname || '/');
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  useEffect(() => {
    const storedToken = window.localStorage.getItem(sessionTokenStorageKey);

    if (!storedToken) {
      setIsRestoringSession(false);
      return undefined;
    }

    let isCurrent = true;

    createSession(storedToken)
      .then((nextSession) => {
        if (isCurrent && nextSession) {
          setSession(nextSession);
          navigate(getHomePath(nextSession.user.role));
        }
      })
      .catch(() => {
        window.localStorage.removeItem(sessionTokenStorageKey);
        window.sessionStorage.clear();
      })
      .finally(() => {
        if (isCurrent) {
          setIsRestoringSession(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  function navigate(nextPath) {
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
  }

  async function signIn(accessToken) {
    const nextSession = await createSession(accessToken);

    if (!nextSession) {
      throw new Error('Enter an account token to sign in.');
    }

    if (session?.user.id !== nextSession.user.id) {
      window.sessionStorage.clear();
    }

    window.localStorage.setItem(sessionTokenStorageKey, nextSession.token);
    window.sessionStorage.clear();
    setSession(nextSession);
    navigate(getHomePath(nextSession.user.role));

    return nextSession;
  }

  function signOut() {
    window.localStorage.removeItem(sessionTokenStorageKey);
    window.sessionStorage.clear();
    setSession(null);
    navigate('/');
  }

  return (
    <Shell
      currentPath={path}
      onNavigate={navigate}
      onSignIn={signIn}
      onSignOut={signOut}
      isRestoringSession={isRestoringSession}
      session={session}
    />
  );
}
