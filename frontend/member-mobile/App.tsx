import { useState } from 'react';

import { MemberNavigation } from './src/navigation';

type Session = {
  name: string;
  role: 'member';
};

export default function App() {
  const [session, setSession] = useState<Session | null>(null);

  async function signIn(accessToken: string) {
    const response = await fetch('/v1/auth/me', {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      throw new Error('Sign-in failed. Check the account token and try again.');
    }

    const principal = await response.json();

    if (principal.role !== 'member') {
      throw new Error('Use an authenticated member account.');
    }

    setSession({
      name: principal.name || principal.subject,
      role: 'member',
    });
  }

  return (
    <MemberNavigation
      onSignIn={signIn}
      onSignOut={() => setSession(null)}
      session={session}
    />
  );
}
