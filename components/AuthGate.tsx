import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/constants/theme';
import { authClient } from '@/lib/authClient';
import { AuthScreen } from './AuthScreen';

/**
 * Single place that protects the whole app: signed-out visitors only ever see
 * the sign-in / sign-up screen, and no ledger data is mounted for them.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Checking your session…</Text>
      </View>
    );
  }

  if (!session) return <AuthScreen />;

  return <>{children}</>;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  loadingText: { color: colors.textMuted, fontSize: 13 },
});
