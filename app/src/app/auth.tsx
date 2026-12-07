import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, WeatherGlyph, type IconName } from '../components/Icon';
import { isAccountConfigured, resetPasswordAccount, signInAccount, signUpAccount } from '../lib/account';
import { font, T } from '../theme';

type AuthMode = 'signin' | 'signup' | 'forgot' | 'sent';

function friendlyAuthError(err: unknown): string {
  if (!(err instanceof Error)) return 'Authentication failed.';
  if (/failed to fetch|network request failed|abort/i.test(err.message)) {
    return 'Cannot reach the ClearSky server. Make sure the backend is running.';
  }
  return err.message;
}

function maskEmail(raw: string): string {
  const trimmed = raw.trim();
  const [user, domain] = trimmed.split('@');
  if (!user || !domain) return trimmed;
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${'*'.repeat(Math.max(3, user.length - visible.length))}@${domain}`;
}

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | 'confirm' | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [passwordMismatch, setPasswordMismatch] = useState(false);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setPasswordMismatch(false);
  };

  const handleAuth = async () => {
    const trimmedEmail = email.trim();
    setPasswordMismatch(false);

    if (!trimmedEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (mode === 'forgot') {
      if (!isAccountConfigured) {
        setErrorMsg('Account service is not configured. Please set EXPO_PUBLIC_API_URL or Supabase keys.');
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        await resetPasswordAccount(trimmedEmail);
        switchMode('sent');
      } catch (err: unknown) {
        setErrorMsg(friendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setPasswordMismatch(true);
      setErrorMsg('ERROR: Passwords do not match!');
      return;
    }
    if (!isAccountConfigured) {
      setErrorMsg('Account service is not configured. Please set EXPO_PUBLIC_API_URL.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      if (mode === 'signup') {
        const { needsConfirmation } = await signUpAccount(trimmedEmail, password);
        if (needsConfirmation) {
          switchMode('sent');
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

  const isHeaderBack = mode === 'forgot' || mode === 'sent';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: T.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, 24) + 16 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Navigation Row */}
        <View style={styles.topRow}>
          {isHeaderBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => switchMode('signin')}
              style={styles.circleBtn}
            >
              <Icon name="back" size={20} color={T.text} strokeWidth={2.1} />
            </Pressable>
          ) : (
            <View style={{ width: 40 }} />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            style={styles.circleBtn}
          >
            <Icon name="close" size={18} color={T.muted} strokeWidth={2.1} />
          </Pressable>
        </View>

        {mode === 'sent' ? (
          <View style={styles.sentWrap}>
            <View style={[styles.sentCard, T.shadow]}>
              <View style={styles.sentBadge}>
                <Icon name="mail" size={30} color={T.accent} strokeWidth={2} />
              </View>
              <Text style={styles.sentTitle}>Check Your Inbox</Text>
              <Text style={styles.sentSub}>
                We&apos;ve sent a verification link to{' '}
                <Text style={{ fontFamily: font.semibold, color: T.text }}>{maskEmail(email)}</Text>.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => switchMode('signin')}
                style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
              >
                <Text style={styles.primaryBtnText}>Back to Sign In</Text>
                <Icon name="arrowRight" size={18} color={T.onAccent} strokeWidth={2.2} />
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => {
                void handleAuth();
              }}
              style={{ padding: 10 }}
            >
              <Text style={{ fontFamily: font.semibold, fontSize: 14, color: T.accent }}>
                Didn&apos;t receive it? Resend email
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: 22 }}>
            {/* Brand Header */}
            {mode === 'forgot' ? (
              <View style={{ gap: 6, paddingTop: 4 }}>
                <Text accessibilityRole="header" style={styles.leftTitle}>Forgot Password</Text>
                <Text style={styles.leftSub}>Enter your email address to receive a password reset link.</Text>
              </View>
            ) : (
              <View style={styles.centerHeader}>
                <View style={styles.emblemWrap}>
                  <WeatherGlyph glyph="partly" size={38} />
                </View>
                <Text accessibilityRole="header" style={styles.centerTitle}>
                  {mode === 'signup' ? 'Sign Up For Free' : 'Sign In'}
                </Text>
                <Text style={styles.centerSub}>
                  {mode === 'signup'
                    ? 'Create your ClearSky account in seconds.'
                    : 'Sync your saved places and custom alerts.'}
                </Text>
              </View>
            )}

            {/* Form Inputs */}
            <View style={{ gap: 16 }}>
              <PillInput
                label="Email Address"
                icon="mail"
                placeholder="you@example.com"
                value={email}
                onChangeText={setEmail}
                focused={focusedField === 'email'}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                keyboardType="email-address"
              />

              {mode !== 'forgot' && (
                <PillInput
                  label="Password"
                  icon="lock"
                  placeholder="Enter your password..."
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    if (passwordMismatch) setPasswordMismatch(false);
                  }}
                  focused={focusedField === 'password'}
                  error={passwordMismatch}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  secure
                  revealed={showPassword}
                  onToggleReveal={() => setShowPassword((s) => !s)}
                />
              )}

              {mode === 'signup' && (
                <PillInput
                  label="Password Confirmation"
                  icon="lock"
                  placeholder="Confirm your password..."
                  value={confirmPassword}
                  onChangeText={(v) => {
                    setConfirmPassword(v);
                    if (passwordMismatch) setPasswordMismatch(false);
                  }}
                  focused={focusedField === 'confirm'}
                  error={passwordMismatch}
                  onFocus={() => setFocusedField('confirm')}
                  onBlur={() => setFocusedField(null)}
                  secure
                  revealed={showConfirm}
                  onToggleReveal={() => setShowConfirm((s) => !s)}
                />
              )}

              {errorMsg && (
                <View accessibilityRole="alert" style={styles.errorBanner}>
                  <Icon name="warn" size={18} color={T.accent} strokeWidth={2.2} />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              )}

              <Pressable
                accessibilityRole="button"
                disabled={loading}
                onPress={handleAuth}
                style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }, loading && { opacity: 0.75 }]}
              >
                {loading ? (
                  <ActivityIndicator color={T.onAccent} />
                ) : (
                  <>
                    <Text style={styles.primaryBtnText}>
                      {mode === 'signup' ? 'Sign Up' : mode === 'forgot' ? 'Reset Password' : 'Sign In'}
                    </Text>
                    <Icon name="arrowRight" size={18} color={T.onAccent} strokeWidth={2.2} />
                  </>
                )}
              </Pressable>
            </View>

            {/* Footer Links */}
            {mode !== 'forgot' && (
              <View style={styles.footer}>
                <Pressable onPress={() => switchMode(mode === 'signup' ? 'signin' : 'signup')} style={{ padding: 6 }}>
                  <Text style={styles.footerText}>
                    {mode === 'signup' ? 'Already have an account? ' : "Don't have an account? "}
                    <Text style={{ fontFamily: font.semibold, color: T.accent }}>
                      {mode === 'signup' ? 'Sign In.' : 'Sign Up.'}
                    </Text>
                  </Text>
                </Pressable>
                {mode === 'signin' && (
                  <Pressable onPress={() => switchMode('forgot')} style={{ padding: 6 }}>
                    <Text style={{ fontFamily: font.semibold, fontSize: 14, color: T.accent }}>
                      Forgot your password?
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PillInput({
  label,
  icon,
  placeholder,
  value,
  onChangeText,
  focused,
  error,
  onFocus,
  onBlur,
  secure,
  revealed,
  onToggleReveal,
  keyboardType,
}: {
  label: string;
  icon: IconName;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  focused: boolean;
  error?: boolean;
  onFocus: () => void;
  onBlur: () => void;
  secure?: boolean;
  revealed?: boolean;
  onToggleReveal?: () => void;
  keyboardType?: 'email-address' | 'default';
}) {
  const ringColor = error || focused ? T.accent : T.border;
  return (
    <View style={{ gap: 7 }}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          {
            borderColor: ringColor,
            borderWidth: error || focused ? 1.5 : 1,
          },
          T.shadow,
        ]}
      >
        <Icon name={icon} size={18} color={error ? T.accent : focused ? T.text : T.muted} strokeWidth={1.9} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={T.muted}
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onBlur={onBlur}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={keyboardType ?? 'default'}
          secureTextEntry={!!secure && !revealed}
        />
        {secure && onToggleReveal && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            onPress={onToggleReveal}
            hitSlop={8}
          >
            <Icon name={revealed ? 'eye' : 'eyeOff'} size={18} color={T.muted} strokeWidth={1.9} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    gap: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerHeader: {
    alignItems: 'center',
    gap: 6,
    paddingTop: 4,
  },
  emblemWrap: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  centerTitle: {
    fontFamily: font.bold,
    fontSize: 28,
    letterSpacing: -0.6,
    color: T.text,
    textAlign: 'center',
  },
  centerSub: {
    fontFamily: font.regular,
    fontSize: 14,
    color: T.muted,
    textAlign: 'center',
  },
  leftTitle: {
    fontFamily: font.bold,
    fontSize: 28,
    letterSpacing: -0.6,
    color: T.text,
  },
  leftSub: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: T.muted,
  },
  inputLabel: {
    fontFamily: font.semibold,
    fontSize: 13,
    color: T.text,
    paddingLeft: 4,
  },
  inputWrap: {
    height: 54,
    borderRadius: 999,
    backgroundColor: T.card,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    color: T.text,
    fontFamily: font.regular,
    fontSize: 15,
    paddingVertical: 0,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: T.alertBg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorText: {
    flex: 1,
    fontFamily: font.semibold,
    fontSize: 13,
    color: T.alertFg,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 999,
    backgroundColor: T.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: font.bold,
    fontSize: 16,
    color: T.onAccent,
  },
  footer: {
    alignItems: 'center',
    gap: 2,
    paddingTop: 4,
  },
  footerText: {
    fontFamily: font.regular,
    fontSize: 14,
    color: T.muted,
  },
  sentWrap: {
    alignItems: 'center',
    gap: 16,
    paddingTop: 18,
  },
  sentCard: {
    width: '100%',
    backgroundColor: T.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: T.border,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  sentBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: T.alertBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  sentTitle: {
    fontFamily: font.bold,
    fontSize: 22,
    color: T.text,
    textAlign: 'center',
  },
  sentSub: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: T.muted,
    textAlign: 'center',
    marginBottom: 6,
  },
});
