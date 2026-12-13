import { useRouter } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import React, { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenFade } from '@/components/ScreenFade';
import { TransactionRow } from '@/components/TransactionRow';
import {
  Button,
  Card,
  EmptyState,
  LoadingState,
  SectionTitle,
} from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { currency, isSameMonth } from '@/lib/format';
import { useLedger } from '@/lib/ledger';
import { paymentAmountOf, saleAmountOf } from '@/lib/ledgerMath';

function StatCard({
  label,
  value,
  tone,
  caption,
}: {
  label: string;
  value: string;
  tone: 'accent' | 'green' | 'red';
  caption: string;
}) {
  const toneColor =
    tone === 'green' ? colors.green : tone === 'red' ? colors.red : '#93C5FD';
  return (
    <View style={styles.statCard}>
      <View style={[styles.statDot, { backgroundColor: toneColor }]} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color: toneColor }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.statCaption}>{caption}</Text>
    </View>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const { ready, entries, customers, balanceFor } = useLedger();

  const stats = useMemo(() => {
    const monthEntries = entries.filter((e) => isSameMonth(e.date));
    const monthSales = monthEntries.reduce((s, e) => s + saleAmountOf(e), 0);
    const monthPayments = monthEntries.reduce((s, e) => s + paymentAmountOf(e), 0);
    const totalDue = customers.reduce((s, c) => s + Math.max(0, balanceFor(c.id)), 0);
    return { monthSales, monthPayments, totalDue };
  }, [entries, customers, balanceFor]);

  const recent = useMemo(
    () =>
      [...entries]
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .slice(0, 10),
    [entries],
  );

  const customerName = (id: string) =>
    customers.find((c) => c.id === id)?.name ?? 'Unknown customer';

  if (!ready) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <LoadingState />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenFade>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.scroll, contentLayout]}
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>JSM Ledger</Text>
            <Text style={styles.title}>Dashboard</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/new-entry')}
            style={styles.headerAction}
          >
            <Plus color={colors.white} size={18} />
            <Text style={styles.headerActionText}>Entry</Text>
          </Pressable>
        </View>

        <View style={styles.statsGrid}>
          <StatCard
            label="Total Sales (This Month)"
            value={currency(stats.monthSales)}
            tone="accent"
            caption="Sale value booked this month"
          />
          <StatCard
            label="Payments Received"
            value={currency(stats.monthPayments)}
            tone="green"
            caption="Received this month across all entries"
          />
          <StatCard
            label="Pending Receivable"
            value={currency(stats.totalDue)}
            tone="red"
            caption="Total outstanding across ledger"
          />
        </View>

        <View style={styles.quickRow}>
          <Button
            label="Add Sale"
            onPress={() =>
              router.push({ pathname: '/(tabs)/new-entry', params: { type: 'sale' } })
            }
            style={{ flex: 1 }}
          />
          <Button
            label="Record Payment"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/(tabs)/new-entry', params: { type: 'payment' } })
            }
            style={{ flex: 1 }}
          />
        </View>

        <SectionTitle
          title="Recent Transactions"
          action={
            <Pressable onPress={() => router.push('/(tabs)/reports')}>
              <Text style={styles.link}>View reports</Text>
            </Pressable>
          }
        />

        {recent.length === 0 ? (
          <Card>
            <EmptyState
              title="No transactions yet"
              message="Record your first sale or payment to start building the ledger."
              action={
                <Button
                  label="Create entry"
                  onPress={() => router.push('/(tabs)/new-entry')}
                />
              }
            />
          </Card>
        ) : (
          recent.map((entry) => (
            <TransactionRow
              key={entry.id}
              entry={entry}
              customerName={customerName(entry.customerId)}
              onPress={() =>
                router.push({
                  pathname: '/customer/[id]',
                  params: { id: entry.customerId },
                })
              }
            />
          ))
        )}

        <View style={styles.footerLinkWrap}>
          <Pressable
            style={styles.footerLink}
            onPress={() => router.push('/(tabs)/customers')}
          >
            <Text style={styles.footerLinkText}>Browse all customers</Text>
            <ChevronRight color={colors.accent} size={18} />
          </Pressable>
        </View>
      </ScrollView>
      </ScreenFade>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 150 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  kicker: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 2 },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md,
    height: 40,
    borderRadius: radius.md,
  },
  headerActionText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  statsGrid: { gap: spacing.md, marginBottom: spacing.lg },
  statCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  statDot: { width: 10, height: 10, borderRadius: 5, marginBottom: spacing.sm },
  statLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  statValue: { fontSize: 24, fontWeight: '800', marginTop: 6 },
  statCaption: { color: colors.textFaint, fontSize: 12, marginTop: 4 },
  quickRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xl },
  link: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  footerLinkWrap: { marginTop: spacing.md },
  footerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  footerLinkText: { color: colors.text, fontWeight: '600' },
});
