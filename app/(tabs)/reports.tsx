import { useRouter } from 'expo-router';
import { ChevronRight, Download, LogOut, Share2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRole } from '@/components/RoleProvider';
import { ScreenFade } from '@/components/ScreenFade';
import { ShareSheet } from '@/components/ShareSheet';
import { Badge, Button, Card, EmptyState, Field, Input, SectionTitle } from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { csvFileName, entriesToCsv, exportCsv } from '@/lib/csv';
import {
  buildRange,
  DateRange,
  describeRange,
  isValidISODate,
  isWithinRange,
  RangeKey,
  toISODate,
} from '@/lib/dateRange';
import { currency, formatDate } from '@/lib/format';
import { useLedger } from '@/lib/ledger';
import { authClient } from '@/lib/authClient';
import { buildCustomerStatement, buildLedgerSummary } from '@/lib/statement';
import {
  customerTotals,
  entryKind,
  paymentAmountOf,
  saleAmountOf,
  unpaidAmountOf,
} from '@/lib/ledgerMath';

const RANGES: { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'custom', label: 'Custom' },
  { key: 'all', label: 'All Time' },
];

export default function ReportsScreen() {
  const router = useRouter();
  const { ready, entries, customers, balanceFor, refresh } = useLedger();
  const { isAdmin } = useRole();
  const { data: session } = authClient.useSession();
  const [rangeKey, setRangeKey] = useState<RangeKey>('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [customerShare, setCustomerShare] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const range: DateRange = useMemo(
    () => buildRange(rangeKey, customFrom || undefined, customTo || undefined),
    [rangeKey, customFrom, customTo],
  );

  const customFromValid = isValidISODate(customFrom);
  const customToValid = isValidISODate(customTo);
  const customOrdered = customFrom <= customTo;

  const customReady =
    rangeKey !== 'custom' || (customFromValid && customToValid && customOrdered);

  const customError =
    rangeKey === 'custom' &&
    (!customFromValid || !customToValid || !customOrdered);

  const report = useMemo(() => {
    const scoped = customReady
      ? entries.filter((e) => isWithinRange(e.date, range))
      : [];
    const sales = scoped.reduce((s, e) => s + saleAmountOf(e), 0);
    const payments = scoped.reduce((s, e) => s + paymentAmountOf(e), 0);
    const unpaid = scoped.reduce((s, e) => s + unpaidAmountOf(e), 0);
    const netChange = sales - payments;

    const modes = ['cash', 'upi', 'cheque'] as const;
    const modeTotals = modes.map((m) => ({
      mode: m,
      total: scoped
        .filter((e) => e.paymentMode === m)
        .reduce((s, e) => s + paymentAmountOf(e), 0),
      count: scoped.filter((e) => e.paymentMode === m && paymentAmountOf(e) > 0).length,
    }));

    const byCustomer = customers
      .map((c) => {
        const scopedTotals = customerTotals(c, scoped);
        const allTotals = customerTotals(c, entries);
        return {
          customer: c,
          due: Math.max(0, allTotals.balance),
          sales: scopedTotals.sales,
          payments: scopedTotals.payments,
          statement: buildCustomerStatement({
            customer: c,
            totals: allTotals,
            entries: entries.filter((e) => e.customerId === c.id),
            recentCount: 10,
          }),
        };
      })
      .sort((a, b) => b.due - a.due);

    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - i));
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      const salesAmt = entries
        .filter((e) => e.date.startsWith(key))
        .reduce((s, e) => s + saleAmountOf(e), 0);
      const payAmt = entries
        .filter((e) => e.date.startsWith(key))
        .reduce((s, e) => s + paymentAmountOf(e), 0);
      return { key, label, sales: salesAmt, payments: payAmt };
    });
    const maxMonth = Math.max(1, ...months.map((m) => Math.max(m.sales, m.payments)));

    return {
      scoped,
      sales,
      payments,
      unpaid,
      netChange,
      modeTotals,
      byCustomer,
      months,
      maxMonth,
      collectionRate: sales > 0 ? Math.round((payments / sales) * 100) : 0,
    };
  }, [entries, customers, balanceFor, range, customReady]);

  const totalDue = report.byCustomer.reduce((s, c) => s + c.due, 0);

  const summary = useMemo(
    () =>
      buildLedgerSummary({
        label: describeRange(range),
        sales: report.sales,
        payments: report.payments,
        unpaid: report.unpaid,
        outstanding: totalDue,
        customers: report.byCustomer.map((c) => ({
          name: c.customer.name,
          due: c.due,
        })),
        entries: report.scoped,
      }),
    [range, report, totalDue],
  );

  const handleExport = async () => {
    if (report.scoped.length === 0) {
      setExportStatus('No transactions to export in this range');
      return;
    }
    setExporting(true);
    setExportStatus(null);
    try {
      const csv = entriesToCsv(report.scoped, customers);
      const fileName = csvFileName(describeRange(range));
      const outcome = await exportCsv({ csv, fileName });
      setExportStatus(
        outcome === 'downloaded'
          ? `Downloaded ${fileName}`
          : outcome === 'shared'
            ? `Shared ${fileName}`
            : `Saved ${fileName} to files`,
      );
    } catch {
      setExportStatus('Could not export CSV. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  if (!ready) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <EmptyState title="Preparing reports" message="Crunching the ledger…" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenFade>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.scroll, contentLayout]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.kicker}>JSM Ledger</Text>
          <Text style={styles.title}>Reports</Text>
        </View>

        <View style={styles.rangeRow}>
          {RANGES.map((r) => (
            <Pressable
              key={r.key}
              onPress={() => {
                setRangeKey(r.key);
                setExportStatus(null);
              }}
              style={[
                styles.rangeChip,
                rangeKey === r.key && styles.rangeChipActive,
              ]}
            >
              <Text
                style={[
                  styles.rangeChipText,
                  rangeKey === r.key && styles.rangeChipTextActive,
                ]}
              >
                {r.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {rangeKey === 'custom' ? (
          <Card style={styles.customCard}>
            <Text style={styles.customTitle}>Custom Range</Text>
            <View style={styles.customRow}>
              <View style={{ flex: 1 }}>
                <Field label="From">
                  <Input
                    value={customFrom}
                    onChangeText={setCustomFrom}
                    placeholder="YYYY-MM-DD"
                    keyboardType="numbers-and-punctuation"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="To">
                  <Input
                    value={customTo}
                    onChangeText={setCustomTo}
                    placeholder="YYYY-MM-DD"
                    keyboardType="numbers-and-punctuation"
                  />
                </Field>
              </View>
            </View>
            {customError ? (
              <Text style={styles.customError}>
                Enter both dates as YYYY-MM-DD, with From on or before To.
              </Text>
            ) : (
              <Text style={styles.customHint}>
                Showing {describeRange(range)} · {report.scoped.length}{' '}
                {report.scoped.length === 1 ? 'entry' : 'entries'}
              </Text>
            )}
            <View style={styles.quickRow}>
              {[
                { label: 'Last 7 days', days: 7 },
                { label: 'Last 30 days', days: 30 },
                { label: 'Last 90 days', days: 90 },
              ].map((q) => (
                <Pressable
                  key={q.days}
                  style={styles.quickChip}
                  onPress={() => {
                    const to = new Date();
                    const from = new Date();
                    from.setDate(from.getDate() - (q.days - 1));
                    setCustomFrom(toISODate(from));
                    setCustomTo(toISODate(to));
                  }}
                >
                  <Text style={styles.quickChipText}>{q.label}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        ) : null}

        <View style={styles.toolbarRow}>
          <View style={styles.rangeSummary}>
            <Text style={styles.rangeSummaryLabel}>Showing</Text>
            <Text style={styles.rangeSummaryValue}>{describeRange(range)}</Text>
            <Text style={styles.rangeSummaryMeta}>
              {report.scoped.length}{' '}
              {report.scoped.length === 1 ? 'transaction' : 'transactions'}
            </Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <Button
            label={exporting ? 'Exporting…' : 'Export CSV'}
            variant="secondary"
            loading={exporting}
            onPress={handleExport}
            style={{ flex: 1 }}
          />
          <Button
            label="Share Statement"
            onPress={() => setShareOpen(true)}
            style={{ flex: 1 }}
          />
        </View>

        {exportStatus ? (
          <View style={styles.statusRow}>
            <Download color={colors.accent} size={14} />
            <Text style={styles.statusText}>{exportStatus}</Text>
          </View>
        ) : null}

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
                <Text style={styles.tileLabel}>Net Change</Text>
                <Text style={[styles.tileValue, { color: colors.text }]}>
                  {currency(report.netChange)}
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
                        {m.mode === 'upi' ? 'UPI / Bank Transfer' : m.mode === 'cash' ? 'Cash' : 'Cheque'}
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
                                  : '#A78BFA',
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
                <Pressable
                  onPress={() =>
                    setCustomerShare({
                      title: `Statement — ${row.customer.name}`,
                      message: row.statement,
                    })
                  }
                  hitSlop={8}
                  style={styles.rowShare}
                >
                  <Share2 color={colors.accent} size={16} />
                </Pressable>
                <ChevronRight color={colors.textFaint} size={16} />
              </Pressable>
            ))}

            <SectionTitle title="Recent Activity" />
            {report.scoped
              .slice()
              .sort((a, b) => (a.date < b.date ? 1 : -1))
              .slice(0, 5)
              .map((e) => {
                const kind = entryKind(e);
                return (
                  <View key={e.id} style={styles.activityRow}>
                    <Badge
                      label={kind === 'payment' ? 'Payment' : kind === 'both' ? 'Sale + Paid' : 'Sale'}
                      tone={kind === 'payment' ? 'green' : 'accent'}
                    />
                    <Text style={styles.activityText} numberOfLines={1}>
                      {e.description}
                    </Text>
                    <Text style={styles.activityDate}>{formatDate(e.date)}</Text>
                  </View>
                );
              })}

            <Pressable
              onPress={() => {
                void refresh();
              }}
              style={styles.resetRow}
            >
              <Text style={styles.resetText}>Refresh data</Text>
            </Pressable>

            <View style={styles.accountCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.accountLabel}>Signed in as</Text>
                <Text style={styles.accountEmail} numberOfLines={1}>
                  {session?.user?.email ?? 'Staff account'}
                </Text>
                <View style={styles.roleRow}>
                  <View
                    style={[
                      styles.roleBadge,
                      isAdmin ? styles.roleBadgeAdmin : styles.roleBadgeStaff,
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleBadgeText,
                        isAdmin ? styles.roleBadgeTextAdmin : styles.roleBadgeTextStaff,
                      ]}
                    >
                      {isAdmin ? 'ADMIN' : 'STAFF'}
                    </Text>
                  </View>
                  <Text style={styles.roleCaption}>
                    {isAdmin
                      ? 'Full access — can remove entries and customers'
                      : 'Can add entries — deletion is admin only'}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => {
                  void authClient.signOut();
                }}
                style={styles.signOutBtn}
                accessibilityRole="button"
              >
                <LogOut color={colors.danger} size={15} />
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
      </ScreenFade>

      <ShareSheet
        visible={shareOpen}
        title="Ledger Statement"
        message={summary}
        onClose={() => setShareOpen(false)}
      />

      <ShareSheet
        visible={customerShare !== null}
        title={customerShare?.title ?? 'Statement'}
        message={customerShare?.message ?? ''}
        onClose={() => setCustomerShare(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 150 },
  header: { marginBottom: spacing.lg },
  kicker: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 2 },
  rangeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
    flexWrap: 'wrap',
  },
  rangeChip: {
    flexGrow: 1,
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
  customCard: { marginBottom: spacing.lg },
  customTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: spacing.md,
  },
  customRow: { flexDirection: 'row', gap: spacing.md },
  customError: { color: colors.danger, fontSize: 12, marginBottom: spacing.md },
  customHint: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.md },
  quickRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickChipText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  toolbarRow: { marginBottom: spacing.md },
  rangeSummary: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  rangeSummaryLabel: {
    color: colors.textFaint,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  rangeSummaryValue: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 4 },
  rangeSummaryMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -spacing.sm,
    marginBottom: spacing.lg,
  },
  statusText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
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
  rowShare: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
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
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  accountLabel: {
    color: colors.textFaint,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  accountEmail: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 2 },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  roleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  roleBadgeAdmin: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  roleBadgeStaff: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  roleBadgeText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  roleBadgeTextAdmin: { color: '#BFDBFE' },
  roleBadgeTextStaff: { color: colors.textMuted },
  roleCaption: { color: colors.textFaint, fontSize: 10, flexShrink: 1 },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  signOutText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
});
