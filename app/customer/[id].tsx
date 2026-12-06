import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Phone,
  Pin,
  Plus,
  Share2,
  StickyNote,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShareSheet } from '@/components/ShareSheet';
import { TransactionRow } from '@/components/TransactionRow';
import { Button, Card, EmptyState, LoadingState } from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { currency, formatDate } from '@/lib/format';
import { useLedger } from '@/lib/ledger';
import { buildCustomerStatement } from '@/lib/statement';

export default function CustomerLedgerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { ready, customers, entriesFor, totalsFor, deleteEntry } = useLedger();
  const [shareOpen, setShareOpen] = useState(false);

  const customer = customers.find((c) => c.id === id);
  const entries = useMemo(() => (customer ? entriesFor(customer.id) : []), [
    customer,
    entriesFor,
  ]);

  const statement = useMemo(() => {
    if (!customer) return '';
    return buildCustomerStatement({
      customer,
      totals: totalsFor(customer.id),
      entries: entriesFor(customer.id),
      recentCount: 10,
    });
  }, [customer, totalsFor, entriesFor]);

  if (!ready) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <LoadingState label="Loading customer ledger…" />
      </SafeAreaView>
    );
  }

  if (!customer) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <EmptyState
          title="Customer not found"
          message="This customer may have been removed."
          action={<Button label="Go back" onPress={() => router.back()} />}
        />
      </SafeAreaView>
    );
  }

  const totals = totalsFor(customer.id);
  const balance = totals.balance;
  const totalSales = totals.sales;
  const totalPayments = totals.payments;
  const settled = balance <= 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.scroll, contentLayout]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={styles.backBtn}
          >
            <ArrowLeft color={colors.text} size={20} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {customer.name}
          </Text>
        </View>

        <Card style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Net Balance Due</Text>
          <Text
            style={[
              styles.balanceValue,
              { color: settled ? colors.green : colors.red },
            ]}
          >
            {currency(Math.abs(balance))}
          </Text>
          <Text style={styles.balanceCaption}>
            {settled
              ? 'Account is settled — no amount pending.'
              : 'Outstanding on this customer.'}
            <Text style={styles.balanceFormula}>
              {currency(totals.opening)} + {currency(totalSales)} −{' '}
              {currency(totalPayments)} = {currency(balance)}
            </Text>
          </Text>

          <View style={styles.balanceStats}>
            <View style={styles.balanceStat}>
              <Text style={styles.balanceStatLabel}>Opening</Text>
              <Text style={styles.balanceStatValue}>{currency(totals.opening)}</Text>
            </View>
            <View style={styles.balanceStatDivider} />
            <View style={styles.balanceStat}>
              <Text style={styles.balanceStatLabel}>Total Sales</Text>
              <Text style={styles.balanceStatValue}>{currency(totalSales)}</Text>
            </View>
            <View style={styles.balanceStatDivider} />
            <View style={styles.balanceStat}>
              <Text style={styles.balanceStatLabel}>Payments</Text>
              <Text style={[styles.balanceStatValue, { color: colors.green }]}>
                {currency(totalPayments)}
              </Text>
            </View>
          </View>
        </Card>

        <View style={styles.actionRow}>
          <Pressable
            onPress={() => setShareOpen(true)}
            style={styles.shareBtn}
            accessibilityRole="button"
          >
            <Share2 color={colors.accent} size={16} />
            <Text style={styles.shareBtnText}>Share Statement</Text>
          </Pressable>
        </View>

        <View style={styles.actionRow}>
          <Button
            label="+ Add Entry"
            onPress={() =>
              router.push({
                pathname: '/(tabs)/new-entry',
                params: { customerId: customer.id },
              })
            }
            style={{ flex: 1 }}
          />
          <Button
            label="Add Payment"
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: '/(tabs)/new-entry',
                params: { customerId: customer.id, type: 'payment' },
              })
            }
            style={{ flex: 1 }}
          />
        </View>

        <Card style={styles.infoCard}>
          <InfoRow icon={<Phone color={colors.textMuted} size={15} />} value={customer.contact} />
          <InfoRow icon={<Pin color={colors.textMuted} size={15} />} value={customer.address} />
          <InfoRow
            icon={<StickyNote color={colors.textMuted} size={15} />}
            value={customer.notes || 'No notes added.'}
          />
          <InfoRow
            icon={<Text style={styles.openingGlyph}>₹</Text>}
            value={`Opening balance: ${currency(customer.openingBalance)}`}
          />
        </Card>

        <Text style={styles.sectionTitle}>Statement</Text>
        {entries.length === 0 ? (
          <Card>
            <EmptyState
              title="No transactions yet"
              message={`Record the first sale or payment for ${customer.name}.`}
              action={
                <Button
                  label="Add entry"
                  onPress={() =>
                    router.push({
                      pathname: '/(tabs)/new-entry',
                      params: { customerId: customer.id },
                    })
                  }
                />
              }
            />
          </Card>
        ) : (
          entries.map((entry) => (
            <View key={entry.id}>
              <TransactionRow entry={entry} />
              <View style={styles.entryMeta}>
                <Text style={styles.entryMetaText}>
                  {entry.quantity > 0
                    ? `Qty ${entry.quantity} × ${currency(entry.unitPrice)}`
                    : '—'}
                  {'  ·  '}
                  {formatDate(entry.date)}
                </Text>
                <Pressable
                  onPress={() => deleteEntry(entry.id)}
                  hitSlop={8}
                  style={styles.entryDelete}
                >
                  <Trash2 color={colors.textFaint} size={13} />
                  <Text style={styles.entryDeleteText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <ShareSheet
        visible={shareOpen}
        title={`Statement — ${customer.name}`}
        message={statement}
        onClose={() => setShareOpen(false)}
      />
    </SafeAreaView>
  );
}

function InfoRow({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <View style={styles.infoRow}>
      {icon}
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flex: 1, color: colors.text, fontSize: 19, fontWeight: '800' },
  balanceCard: { marginBottom: spacing.lg },
  balanceLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  balanceValue: { fontSize: 34, fontWeight: '800', marginTop: 6 },
  balanceCaption: { color: colors.textMuted, fontSize: 12, marginTop: 6, lineHeight: 18 },
  balanceFormula: {
    color: colors.textFaint,
    fontSize: 11,
    marginTop: 6,
    fontWeight: '600',
  },
  balanceStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  balanceStat: { flex: 1 },
  balanceStatDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
    marginHorizontal: spacing.lg,
  },
  balanceStatLabel: { color: colors.textFaint, fontSize: 11, textTransform: 'uppercase', fontWeight: '700' },
  balanceStatValue: { color: colors.text, fontSize: 17, fontWeight: '800', marginTop: 4 },
  actionRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
    paddingHorizontal: spacing.lg,
  },
  shareBtnText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
  infoCard: { marginBottom: spacing.lg },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6 },
  infoValue: { color: colors.text, fontSize: 13, flex: 1 },
  openingGlyph: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  entryMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    marginTop: -spacing.xs,
    marginBottom: spacing.md,
  },
  entryMetaText: { color: colors.textFaint, fontSize: 11 },
  entryDelete: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  entryDeleteText: { color: colors.textFaint, fontSize: 11 },
});
