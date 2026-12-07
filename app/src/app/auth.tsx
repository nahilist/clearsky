import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, Notice, Screen, Title } from '../components/ui';
import { isAccountConfigured, signInAccount, signUpAccount } from '../lib/account';
import { font, T } from '../theme';

function friendlyAuthError(err: unknown): string {
  if (!(err instanceof Error)) return 'Authentication failed.';
  if (/failed to fetch|network request failed|abort/i.test(err.message)) {
    return 'Cannot reach the ClearSky server. Make sure the backend is running.';
  }
  return err.message;
}

export default function AuthScreen() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  };

  const handleAuth = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (isSignUp && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (!isAccountConfigured) {
      setErrorMsg('Account service is not configured. Please set EXPO_PUBLIC_API_URL.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (isSignUp) {
        const { needsConfirmation } = await signUpAccount(trimmedEmail, password);
        if (needsConfirmation) {
          setSuccessMsg('Account created! Please check your email to confirm registration.');
        } else {
          close();
        }
      } else {
        await signInAccount(trimmedEmail, password);
        close();
      }
    } catch (err: unknown) {
      setErrorMsg(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen tabs={false}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title>{isSignUp ? 'Create Account' : 'Sign In'}</Title>
        <Pressable onPress={close} style={{ padding: 8 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: T.link }}>Close</Text>
        </Pressable>
      </View>

      <Text style={{ fontFamily: font.regular, fontSize: 15, color: T.muted }}>
        Sign in to save your locations and sync custom weather alert preferences across all your devices.
      </Text>

      {errorMsg && <Notice tone="error">{errorMsg}</Notice>}
      {successMsg && <Notice tone="info">{successMsg}</Notice>}

      <Card style={{ gap: 14 }}>
        <View style={{ gap: 6 }}>
          <Text style={styles.inputLabel}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={T.muted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.inputLabel}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor={T.muted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </View>

        <View style={{ marginTop: 8 }}>
          <Button
            title={loading ? 'Please wait...' : isSignUp ? 'Sign Up' : 'Sign In'}
            onPress={handleAuth}
            loading={loading}
          />
        </View>
      </Card>

      <View style={{ alignItems: 'center', marginTop: 12 }}>
        <Pressable
          onPress={() => {
            setIsSignUp(!isSignUp);
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          style={{ padding: 10 }}
        >
          <Text style={{ fontFamily: font.semibold, fontSize: 14, color: T.link }}>
            {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Create one"}
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  inputLabel: {
    fontFamily: font.semibold,
    fontSize: 14,
    color: T.text,
  },
  input: {
    backgroundColor: T.chip,
    color: T.text,
    fontFamily: font.regular,
    fontSize: 16,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: T.border,
  },
});
