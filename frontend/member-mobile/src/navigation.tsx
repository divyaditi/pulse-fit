import { useState } from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, spacing } from './theme';

type RootStackParamList = {
  SignIn: undefined;
  Membership: undefined;
};

type Session = {
  name: string;
  role: 'member';
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.light.background,
    card: colors.light.surface,
    primary: colors.light.accent,
    text: colors.light.text,
    border: colors.light.border,
  },
};

function SignInScreen({ onSignIn }: { onSignIn: (accessToken: string) => Promise<void> }) {
  const [accessToken, setAccessToken] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit() {
    if (!accessToken.trim()) {
      setError('Enter an authenticated member token.');
      return;
    }

    setError('');
    setPending(true);
    try {
      await onSignIn(accessToken);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Sign-in failed.');
    } finally {
      setPending(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        Pulse Fit
      </Text>
      <Text style={styles.copy}>
        Member access opens directly to membership details after authentication.
      </Text>
      <TextInput
        accessibilityLabel="Account token"
        autoCapitalize="none"
        onChangeText={setAccessToken}
        placeholder="Account token"
        secureTextEntry
        style={styles.input}
        value={accessToken}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        accessibilityRole="button"
        disabled={pending}
        onPress={submit}
        style={styles.button}
      >
        <Text style={styles.buttonText}>{pending ? 'Signing in' : 'Sign in'}</Text>
      </Pressable>
    </View>
  );
}

function MembershipScreen({ onSignOut, session }: {
  onSignOut: () => void;
  session: Session;
}) {
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        My membership
      </Text>
      <Text style={styles.copy}>
        {session.name} is signed in with protected member scope.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onSignOut}
        style={styles.outlineButton}
      >
        <Text style={styles.outlineText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

export function MemberNavigation({
  onSignIn,
  onSignOut,
  session,
}: {
  onSignIn: (accessToken: string) => Promise<void>;
  onSignOut: () => void;
  session: Session | null;
}) {
  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator>
        {session ? (
          <Stack.Screen name="Membership" options={{ title: 'My membership' }}>
            {() => <MembershipScreen onSignOut={onSignOut} session={session} />}
          </Stack.Screen>
        ) : (
          <Stack.Screen name="SignIn" options={{ title: 'Pulse Fit' }}>
            {() => <SignInScreen onSignIn={onSignIn} />}
          </Stack.Screen>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.light.background,
    flex: 1,
    gap: spacing.md,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  title: {
    color: colors.light.text,
    fontSize: 36,
    fontWeight: '700',
  },
  copy: {
    color: colors.light.muted,
    fontSize: 16,
    lineHeight: 24,
  },
  error: {
    color: colors.status.danger,
    fontSize: 14,
  },
  input: {
    backgroundColor: colors.light.surface,
    borderColor: colors.light.border,
    borderRadius: 6,
    borderWidth: 1,
    color: colors.light.text,
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.light.accent,
    borderRadius: 6,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  outlineButton: {
    alignItems: 'center',
    borderColor: colors.light.accent,
    borderRadius: 6,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  outlineText: {
    color: colors.light.accent,
    fontWeight: '700',
  },
});
