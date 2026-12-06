import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Card, EmptyState, SectionTitle } from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { currency, formatDate } from '@/lib/format';
import { useLedger } from '@/lib/ledger';

type Range = 'month' | 'quarter' | 'all';

const RANGES: { key: Range; label: string }[] = [
  { key: 'month', label: 'This Month' },
  { key: 'quarter', label: 'Last 90 Days' },
  { key: 'all', label: 'All Time' },
];

const withinRange = (date: string, range: Range) => {
  if (range === 'all') return true;
  const d = new Date(`${date}T00:00:00`).getTime();
  const now = Date.now();
  const days = range === 'month' ? 30 : 90;
  return now - d <= days * 86400000;
};

export default function ReportsScreen() {
  const router = useRouter();
  const { ready, entries, customers, balanceFor, resetData } = useLedger();
  const [range, setRange] = useState<Range>('month');

  const report = useMemo(() => {
    const scoped = entries.filter((e) => withinRange(e.date, range));
    const sales = scoped
      .filter((e) => e.type === 'sale')
      .reduce((s, e) => s + e.amount, 0);
    const payments = scoped
      .filter((e) => e.type === 'payment')
      .reduce((s, e) => s + e.amount, 0);
    const unpaid = scoped
      .filter((e) => e.type === 'sale' && e.paymentMode === 'credit')
      .reduce((s, e) => s + e.amount, 0);
    const paidAtSale = scoped
      .filter((e) => e.type === 'sale' && e.paymentMode !== 'credit')
      .reduce((s, e) => s + e.amount, 0);

    const modes = ['cash', 'upi', 'credit'] as const;
    const modeTotals = modes.map((m) => ({
      mode: m,
      total: scoped
        .filter((e) => e.paymentMode === m)
        .reduce((s, e) => s + e.amount, 0),
      count: scoped.filter((e) => e.paymentMode === m).length,
    }));

    const byCustomer = customers
      .map((c) => ({
        customer: c,
        due: Math.max(0, balanceFor(c.id)),
        sales: scoped
          .filter((e) => e.customerId === c.id && e.type === 'sale')
          .reduce((s, e) => s + e.amount, 0),
        payments: scoped
          .filter((e) => e.customerId === c.id && e.type === 'payment')
          .reduce((s, e) => s + e.amount, 0),
      }))
      .sort((a, b) => b.due - a.due);

    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - i));
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      const salesAmt = entries
        .filter((e) => e.type === 'sale' && e.date.startsWith(key))
        .reduce((s, e) => s + e.amount, 0);
      const payAmt = entries
        .filter((e) => e.type === 'payment' && e.date.startsWith(key))
        .reduce((s, e) => s + e.amount, 0);
      return { key, label, sales: salesAmt, payments: payAmt };
    });
    const maxMonth = Math.max(1, ...months.map((m) => Math.max(m.sales, m.payments)));

    return {
      scoped,
      sales,
      payments,
      unpaid,
      paidAtSale,
      modeTotals,
      byCustomer,
      months,
      maxMonth,
      collectionRate: sales > 0 ? Math.round((payments / sales) * 100) : 0,
    };
  }, [entries, customers, balanceFor, range]);

  if (!ready) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <EmptyState title="Preparing reports" message="Crunching the ledger…" />
      </SafeAreaView>
    );
  }

  const totalDue = report.byCustomer.reduce((s, c) => s + c.due, 0);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.scroll, contentLayout]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.kicker}>Sales Ledger</Text>
          <Text style={styles.title}>Reports</Text>
        </View>

        <View style={styles.rangeRow}>
          {RANGES.map((r) => (
            <Pressable
              key={r.key}
              onPress={() => setRange(r.key)}
              style={[styles.rangeChip, range === r.key && styles.rangeChipActive]}
            >
              <Text
                style={[
                  styles.rangeChipText,
                  range === r.key && styles.rangeChipTextActive,
                ]}
              >
                {r.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {report.scoped.length === 0 ? (
          <Card>
            <EmptyState
              title="No data in this range"
              message="Try a wider date range or record new transactions."
              action={
                <Pressable onPress={() => router.push('/(tabs)/new-entry')}>
                  <Text style={styles.link}>Create an entry</Text>
                </Pressable>
              }
            />
          </Card>
        ) : (
          <>
            <View style={styles.grid}>
              <View style={styles.tile}>
                <Text style={styles.tileLabel}>Total Sales</Text>
                <Text style={[styles.tileValue, { color: '#93C5FD' }]}>
                  {currency(report.sales)}
                </Text>
              </View>
              <View style={styles.tile}>
                <Text style={styles.tileLabel}>Payments Received</Text>
                <Text style={[styles.tileValue, { color: colors.green }]}>
                  {currency(report.payments)}
                </Text>
              </View>
              <View style={styles.tile}>
                <Text style={styles.tileLabel}>Credit / Unpaid</Text>
                <Text style={[styles.tileValue, { color: colors.red }]}>
                  {currency(report.unpaid)}
                </Text>
              </View>
              <View style={styles.tile}>
                <Text style={styles.tileLabel}>Paid at Sale</Text>
                <Text style={[styles.tileValue, { color: colors.text }]}>
                  {currency(report.paidAtSale)}
                </Text>
              </View>
            </View>

            <Card style={{ marginBottom: spacing.lg }}>
              <SectionTitle title="Collection Performance" />
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.min(100, report.collectionRate)}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {report.collectionRate}% of sales value collected as payment in this period
              </Text>
              <View style={styles.kvRow}>
                <Text style={styles.kvKey}>Outstanding across ledger</Text>
                <Text style={[styles.kvVal, { color: colors.red }]}>
                  {currency(totalDue)}
                </Text>
              </View>
            </Card>

            <SectionTitle title="Monthly Trend (last 6 months)" />
            <Card style={{ marginBottom: spacing.lg }}>
              {report.months.map((m) => (
                <View key={m.key} style={styles.barGroup}>
                  <View style={styles.barLabels}>
                    <Text style={styles.barLabel}>{m.label}</Text>
                    <Text style={styles.barValues}>
                      {currency(m.sales)} · {currency(m.payments)}
                    </Text>
                  </View>
                  <View style={styles.barsRow}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.bar,
                          styles.barSales,
                          { height: Math.max(4, (m.sales / report.maxMonth) * 90) },
                        ]}
                      />
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.bar,
                          styles.barPayments,
                          { height: Math.max(4, (m.payments / report.maxMonth) * 90) },
                        ]}
                      />
                    </View>
                  </View>
                </View>
              ))}
              <View style={styles.legend}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.accent }]} />
                  <Text style={styles.legendText}>Sales</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.green }]} />
                  <Text style={styles.legendText}>Payments</Text>
                </View>
              </View>
            </Card>

            <SectionTitle title="Payment Mode Split" />
            <Card style={{ marginBottom: spacing.lg }}>
              {report.modeTotals.map((m) => {
                const share = report.sales + report.payments > 0
                  ? Math.round((m.total / (report.sales + report.payments)) * 100)
                  : 0;
                return (
                  <View key={m.mode} style={styles.modeRow}>
                    <View style={styles.modeHead}>
                      <Text style={styles.modeName}>
                        {m.mode === 'upi' ? 'UPI / Bank Transfer' : m.mode === 'cash' ? 'Cash' : 'Credit'}
                      </Text>
                      <Text style={styles.modeValue}>
                        {currency(m.total)} ({share}%)
                      </Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${Math.min(100, share)}%`,
                            backgroundColor:
                              m.mode === 'cash'
                                ? colors.green
                                : m.mode === 'upi'
                                  ? colors.accent
                                  : colors.red,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.modeCount}>{m.count} transactions</Text>
                  </View>
                );
              })}
            </Card>

            <SectionTitle title="Receivables by Customer" />
            {report.byCustomer.map((row) => (
              <Pressable
                key={row.customer.id}
                style={styles.customerReport}
                onPress={() =>
                  router.push({
                    pathname: '/customer/[id]',
                    params: { id: row.customer.id },
                  })
                }
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>{row.customer.name}</Text>
                  <Text style={styles.customerMeta}>
                    Sales {currency(row.sales)} · Paid {currency(row.payments)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text
                    style={[
                      styles.customerDue,
                      { color: row.due > 0 ? colors.red : colors.green },
                    ]}
                  >
                    {currency(row.due)}
                  </Text>
                  <Text style={styles.customerMeta}>{row.due > 0 ? 'Due' : 'Settled'}</Text>
                </View>
                <ChevronRight color={colors.textFaint} size={16} />
              </Pressable>
            ))}

            <SectionTitle title="Recent Activity" />
            {report.scoped
              .slice()
              .sort((a, b) => (a.date < b.date ? 1 : -1))
              .slice(0, 5)
              .map((e) => (
                <View key={e.id} style={styles.activityRow}>
                  <Badge
                    label={e.type === 'payment' ? 'Payment' : 'Sale'}
                    tone={e.type === 'payment' ? 'green' : 'accent'}
                  />
                  <Text style={styles.activityText} numberOfLines={1}>
                    {e.description}
                  </Text>
                  <Text style={styles.activityDate}>{formatDate(e.date)}</Text>
                </View>
              ))}

            <Pressable
              onPress={resetData}
              style={styles.resetRow}
            >
              <Text style={styles.resetText}>Reset demo data</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  header: { marginBottom: spacing.lg },
  kicker: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 2 },
  rangeRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  rangeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rangeChipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  rangeChipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  rangeChipTextActive: { color: '#BFDBFE' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.lg },
  tile: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  tileLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  tileValue: { fontSize: 19, fontWeight: '800', marginTop: 6 },
  progressTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: colors.green },
  progressText: { color: colors.textMuted, fontSize: 12, marginTop: spacing.sm },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  kvKey: { color: colors.textMuted, fontSize: 13 },
  kvVal: { fontSize: 15, fontWeight: '800' },
  barGroup: { marginBottom: spacing.lg },
  barLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  barLabel: { color: colors.text, fontSize: 13, fontWeight: '700' },
  barValues: { color: colors.textFaint, fontSize: 11 },
  barsRow: { flexDirection: 'row', gap: spacing.sm },
  barTrack: { flex: 1, justifyContent: 'flex-end' },
  bar: { borderRadius: radius.sm },
  barSales: { backgroundColor: colors.accent, width: '100%' },
  barPayments: { backgroundColor: colors.green, width: '100%' },
  legend: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.textMuted, fontSize: 12 },
  modeRow: { marginBottom: spacing.lg },
  modeHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modeName: { color: colors.text, fontSize: 13, fontWeight: '700' },
  modeValue: { color: colors.textMuted, fontSize: 12 },
  modeCount: { color: colors.textFaint, fontSize: 11, marginTop: 4 },
  customerReport: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  customerName: { color: colors.text, fontWeight: '700', fontSize: 14 },
  customerMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  customerDue: { fontSize: 15, fontWeight: '800' },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  activityText: { flex: 1, color: colors.text, fontSize: 13 },
  activityDate: { color: colors.textFaint, fontSize: 11 },
  link: { color: colors.accent, fontWeight: '700' },
  resetRow: {
    marginTop: spacing.lg,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetText: { color: colors.textFaint, fontSize: 12, fontWeight: '600' },
});
