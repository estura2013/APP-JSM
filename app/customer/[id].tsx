import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Phone,
  Pin,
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
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useRole } from '@/components/RoleProvider';
import { ScreenFade } from '@/components/ScreenFade';
import { ShareSheet } from '@/components/ShareSheet';
import { Button, Card, EmptyState, LoadingState } from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { currency } from '@/lib/format';
import { useLedger } from '@/lib/ledger';
import { formatDateShort, buildCustomerStatement } from '@/lib/statement';
import { LedgerEntry } from '@/lib/types';

export default function CustomerLedgerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { ready, customers, statementFor, totalsFor, deleteEntry } = useLedger();
  const { isAdmin } = useRole();
  const [shareOpen, setShareOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<LedgerEntry | null>(null);

  const customer = customers.find((c) => c.id === id);

  const rows = useMemo(
    () => (customer ? statementFor(customer.id) : []),
    [customer, statementFor],
  );

  const statement = useMemo(() => {
    if (!customer) return '';
    return buildCustomerStatement({
      customer,
      totals: totalsFor(customer.id),
      entries: rows.map((r) => r.entry),
      recentCount: 10,
    });
  }, [customer, totalsFor, rows]);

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
  const settled = balance <= 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenFade>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.scroll, contentLayout]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
            <ArrowLeft color={colors.text} size={20} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {customer.name}
          </Text>
        </View>

        <Card style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Net Balance Due</Text>
          <Text
            style={[styles.balanceValue, { color: settled ? colors.green : colors.red }]}
          >
            {currency(Math.abs(balance))}
          </Text>
          <Text style={styles.balanceCaption}>
            {settled ? 'Account is settled — no amount pending.' : 'Outstanding on this customer.'}
            <Text style={styles.balanceFormula}>
              {currency(totals.opening)} + {currency(totals.sales)} − {currency(totals.payments)} ={' '}
              {currency(balance)}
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
              <Text style={styles.balanceStatValue}>{currency(totals.sales)}</Text>
            </View>
            <View style={styles.balanceStatDivider} />
            <View style={styles.balanceStat}>
              <Text style={styles.balanceStatLabel}>Total Paid</Text>
              <Text style={[styles.balanceStatValue, { color: colors.green }]}>
                {currency(totals.payments)}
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
        {rows.length === 0 ? (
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
          <Card style={styles.tableCard}>
            <View style={[styles.tableRow, styles.tableHead]}>
              <Text style={[styles.th, styles.colDate]}>Date</Text>
              <Text style={[styles.th, styles.colDesc]}>Description</Text>
              <Text style={[styles.th, styles.colNum]}>Sale (+)</Text>
              <Text style={[styles.th, styles.colNum]}>Paid (-)</Text>
              <Text style={[styles.th, styles.colBal]}>Balance</Text>
              <View style={styles.colAction} />
            </View>

            <View style={[styles.tableRow, styles.openingRow]}>
              <Text style={[styles.tdMuted, styles.colDate]}>—</Text>
              <Text style={[styles.tdMuted, styles.colDesc]}>Opening Balance</Text>
              <Text style={[styles.tdMuted, styles.colNum]}>—</Text>
              <Text style={[styles.tdMuted, styles.colNum]}>—</Text>
              <Text style={[styles.tdStrong, styles.colBal]}>
                {currency(customer.openingBalance)}
              </Text>
              <View style={styles.colAction} />
            </View>

            {rows.map(({ entry, sale, paid, runningBalance }) => (
              <View key={entry.id} style={styles.tableRow}>
                <Text style={[styles.tdMuted, styles.colDate]}>
                  {formatDateShort(entry.date)}
                </Text>
                <View style={styles.colDesc}>
                  <Text style={styles.tdDesc} numberOfLines={2}>
                    {entry.description}
                  </Text>
                  {entry.remarks ? (
                    <Text style={styles.tdRemark} numberOfLines={1}>
                      {entry.remarks}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.tdSale, styles.colNum]}>
                  {sale > 0 ? currency(sale) : '—'}
                </Text>
                <Text style={[styles.tdPaid, styles.colNum]}>
                  {paid > 0 ? currency(paid) : '—'}
                </Text>
                <Text
                  style={[
                    styles.tdBal,
                    styles.colBal,
                    { color: runningBalance > 0 ? colors.red : colors.green },
                  ]}
                >
                  {currency(runningBalance)}
                </Text>
                {isAdmin ? (
                  <Pressable
                    onPress={() => setPendingDelete(entry)}
                    hitSlop={8}
                    style={styles.colAction}
                    accessibilityLabel="Delete entry"
                  >
                    <Trash2 color={colors.textFaint} size={14} />
                  </Pressable>
                ) : (
                  <View style={styles.colAction} />
                )}
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
      </ScreenFade>

      <ShareSheet
        visible={shareOpen}
        title={`Statement — ${customer.name}`}
        message={statement}
        onClose={() => setShareOpen(false)}
      />

      <ConfirmDialog
        visible={pendingDelete !== null}
        title="Delete this entry?"
        message={
          pendingDelete
            ? `"${pendingDelete.description}" on ${formatDateShort(
                pendingDelete.date,
              )} will be permanently removed and the balance recalculated.`
            : ''
        }
        confirmLabel="Delete Entry"
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          try {
            await deleteEntry(pendingDelete.id);
          } finally {
            setPendingDelete(null);
          }
        }}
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
  balanceFormula: { color: colors.textFaint, fontSize: 11, marginTop: 6, fontWeight: '600' },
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
    flex: 1,
  },
  shareBtnText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
  infoCard: { marginBottom: spacing.lg },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6 },
  infoValue: { color: colors.text, fontSize: 13, flex: 1 },
  openingGlyph: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: spacing.md },
  tableCard: { padding: 0, overflow: 'hidden' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 4,
  },
  tableHead: { backgroundColor: colors.surfaceAlt },
  openingRow: { backgroundColor: colors.surfaceAlt },
  th: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  colDate: { width: 52 },
  colDesc: { flex: 1, minWidth: 0 },
  colNum: { width: 62, textAlign: 'right' },
  colBal: { width: 70, textAlign: 'right' },
  colAction: { width: 24, alignItems: 'flex-end' },
  tdMuted: { color: colors.textMuted, fontSize: 11 },
  tdDesc: { color: colors.text, fontSize: 12, fontWeight: '600' },
  tdRemark: { color: colors.textFaint, fontSize: 10, marginTop: 1 },
  tdStrong: { color: colors.text, fontSize: 12, fontWeight: '800' },
  tdSale: { color: colors.red, fontSize: 12, fontWeight: '700' },
  tdPaid: { color: colors.green, fontSize: 12, fontWeight: '700' },
  tdBal: { fontSize: 12, fontWeight: '800' },
});
