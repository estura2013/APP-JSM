import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import { formatDate, signedCurrency } from '@/lib/format';
import { LedgerEntry, PaymentMode } from '@/lib/types';
import { Badge } from './ui';

export const modeLabel = (mode: PaymentMode) =>
  mode === 'upi' ? 'UPI / Bank' : mode === 'cash' ? 'Cash' : 'Credit';

export function TransactionRow({
  entry,
  customerName,
  onPress,
}: {
  entry: LedgerEntry;
  customerName?: string;
  onPress?: () => void;
}) {
  const isPayment = entry.type === 'payment';
  const unpaid = entry.type === 'sale' && entry.paymentMode === 'credit';
  const amountColor = isPayment ? colors.green : unpaid ? colors.red : colors.text;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.marker, { backgroundColor: amountColor }]} />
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
          <Text style={styles.meta}>{modeLabel(entry.paymentMode)}</Text>
        </View>
        {entry.remarks ? (
          <Text style={styles.remarks} numberOfLines={1}>
            {entry.remarks}
          </Text>
        ) : null}
      </View>
      <View style={styles.right}>
        <Text style={[styles.amount, { color: amountColor }]}>
          {isPayment ? `+${signedCurrency(entry.amount)}` : `-${signedCurrency(entry.amount)}`}
        </Text>
        <View style={{ marginTop: spacing.xs, alignSelf: 'flex-end' }}>
          {isPayment ? (
            <Badge label="Payment" tone="green" />
          ) : unpaid ? (
            <Badge label="Unpaid" tone="red" />
          ) : (
            <Badge label="Paid" tone="accent" />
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
  amount: { fontSize: 15, fontWeight: '800' },
});
