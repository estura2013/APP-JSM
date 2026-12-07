import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import { formatDate } from '@/lib/format';
import { currency } from '@/lib/format';
import { LedgerEntry, PAYMENT_MODE_LABEL } from '@/lib/types';
import { entryKind, paymentAmountOf, saleAmountOf } from '@/lib/ledgerMath';
import { Badge } from './ui';

export const modeLabel = (entry: LedgerEntry) =>
  paymentAmountOf(entry) > 0 ? PAYMENT_MODE_LABEL[entry.paymentMode] : 'Credit';

export function TransactionRow({
  entry,
  customerName,
  onPress,
}: {
  entry: LedgerEntry;
  customerName?: string;
  onPress?: () => void;
}) {
  const kind = entryKind(entry);
  const sale = saleAmountOf(entry);
  const paid = paymentAmountOf(entry);
  const markerColor = kind === 'payment' ? colors.green : colors.red;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.marker, { backgroundColor: markerColor }]} />
      <View style={styles.body}>
        <Text style={styles.description} numberOfLines={1}>
          {entry.description}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{formatDate(entry.date)}</Text>
          <Text style={styles.dot}>•</Text>
          {customerName ? (
            <>
              <Text style={styles.meta} numberOfLines={1}>
                {customerName}
              </Text>
              <Text style={styles.dot}>•</Text>
            </>
          ) : null}
          <Text style={styles.meta}>{modeLabel(entry)}</Text>
        </View>
        {entry.remarks ? (
          <Text style={styles.remarks} numberOfLines={1}>
            {entry.remarks}
          </Text>
        ) : null}
      </View>
      <View style={styles.right}>
        {sale > 0 ? (
          <Text style={[styles.amount, { color: colors.red }]}>+{currency(sale)}</Text>
        ) : null}
        {paid > 0 ? (
          <Text style={[styles.amount, { color: colors.green }]}>-{currency(paid)}</Text>
        ) : null}
        <View style={{ marginTop: spacing.xs, alignSelf: 'flex-end' }}>
          {kind === 'payment' ? (
            <Badge label="Payment" tone="green" />
          ) : kind === 'both' ? (
            <Badge label="Sale + Paid" tone="accent" />
          ) : (
            <Badge label="Credit Sale" tone="red" />
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  pressed: { opacity: 0.75 },
  marker: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  body: { flex: 1 },
  description: { color: colors.text, fontWeight: '600', fontSize: 15 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2, gap: 5 },
  meta: { color: colors.textMuted, fontSize: 12, flexShrink: 1 },
  dot: { color: colors.textFaint, fontSize: 12 },
  remarks: { color: colors.textFaint, fontSize: 12, marginTop: 4, fontStyle: 'italic' },
  right: { alignItems: 'flex-end' },
  amount: { fontSize: 14, fontWeight: '800' },
});
