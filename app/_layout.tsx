import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { View } from 'react-native';
import { AuthGate } from '@/components/AuthGate';
import { RoleProvider } from '@/components/RoleProvider';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { LedgerProvider } from '@/lib/ledger';
import { colors } from '@/constants/theme';

export default function RootLayout() {
  useFrameworkReady();

  return (
    <AuthGate>
      <RoleProvider>
        <LedgerProvider>
          <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.bg },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="customer/[id]"
                options={{ headerShown: false, animation: 'slide_from_right' }}
              />
              <Stack.Screen name="+not-found" />
            </Stack>
            <StatusBar style="light" />
          </View>
        </LedgerProvider>
      </RoleProvider>
    </AuthGate>
  );
}
