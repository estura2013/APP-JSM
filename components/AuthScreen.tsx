import { Lock, Mail, User } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Input } from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { authClient } from '@/lib/authClient';

export function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isSignup = mode === 'signup';

  const submit = async () => {
    setError('');
    if (isSignup && !name.trim()) {
      setError('Enter your name');
      return;
    }
    if (!email.trim() || !password) {
      setError('Enter your email and password');
      return;
    }
    if (isSignup && password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      const result = isSignup
        ? await authClient.signUp.email({
            name: name.trim(),
            email: email.trim(),
            password,
          })
        : await authClient.signIn.email({
            email: email.trim(),
            password,
          });
      if (result.error) {
        setError(result.error.message || 'Something went wrong. Please try again.');
      }
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.card, contentLayout]}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>JSM</Text>
            </View>
            <Text style={styles.kicker}>JSM Ledger</Text>
            <Text style={styles.title}>{isSignup ? 'Create your account' : 'Staff sign in'}</Text>
            <Text style={styles.subtitle}>
              {isSignup
                ? 'Account creation is invite-only. Use the email your workspace admin invited.'
                : 'Sign in to view and record sales ledger entries.'}
            </Text>

            {isSignup ? (
              <View style={styles.inviteNote}>
                <Text style={styles.inviteNoteText}>
                  Not invited yet? Ask your admin to send an invitation from
                  Workspace Control.
                </Text>
              </View>
            ) : null}

            <View style={styles.form}>
              {isSignup ? (
                <Field label="Full Name">
                  <View style={styles.inputWrap}>
                    <User color={colors.textFaint} size={16} />
                    <Input
                      value={name}
                      onChangeText={setName}
                      placeholder="Your name"
                      style={styles.input}
                      autoCapitalize="words"
                    />
                  </View>
                </Field>
              ) : null}

              <Field label="Email">
                <View style={styles.inputWrap}>
                  <Mail color={colors.textFaint} size={16} />
                  <Input
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@company.com"
                    style={styles.input}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                  />
                </View>
              </Field>

              <Field label="Password">
                <View style={styles.inputWrap}>
                  <Lock color={colors.textFaint} size={16} />
                  <Input
                    value={password}
                    onChangeText={setPassword}
                    placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                    style={styles.input}
                    secureTextEntry
                    autoCapitalize="none"
                  />
                </View>
              </Field>

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Button
                label={isSignup ? 'Create Account' : 'Sign In'}
                onPress={submit}
                loading={loading}
              />

              <Pressable
                onPress={() => {
                  setMode(isSignup ? 'signin' : 'signup');
                  setError('');
                }}
                style={styles.toggle}
              >
                <Text style={styles.toggleText}>
                  {isSignup ? 'Already have an account? ' : "Don't have an account? "}
                  <Text style={styles.toggleLink}>
                    {isSignup ? 'Sign in' : 'Sign up'}
                  </Text>
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  brandMark: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brandMarkText: { color: colors.white, fontWeight: '900', fontSize: 15, letterSpacing: 0.5 },
  kicker: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: { color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 4 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 6, lineHeight: 19 },
  inviteNote: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  inviteNoteText: { color: '#BFDBFE', fontSize: 12, lineHeight: 17 },
  form: { marginTop: spacing.xl },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  input: {
    flex: 1,
    backgroundColor: 'transparent',
    borderWidth: 0,
    minHeight: 20,
    padding: 0,
    paddingVertical: 12,
  },
  errorBox: {
    backgroundColor: colors.redSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { color: '#FCA5A5', fontSize: 13, lineHeight: 18 },
  toggle: { marginTop: spacing.lg, alignItems: 'center' },
  toggleText: { color: colors.textMuted, fontSize: 13 },
  toggleLink: { color: colors.accent, fontWeight: '700' },
});
