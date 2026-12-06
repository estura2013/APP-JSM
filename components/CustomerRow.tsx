import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import { currency, initials } from '@/lib/format';
import { Customer } from '@/lib/types';

export function CustomerRow({
  customer,
  balance,
  onPress,
}: {
  customer: Customer;
  balance: number;
  onPress: () => void;
}) {
  const due = balance > 0;
  const advance = balance < 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials(customer.name)}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {customer.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {customer.contact}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {customer.address}
        </Text>
      </View>
      <View style={styles.right}>
        <Text
          style={[
            styles.balance,
            { color: due ? colors.red : colors.green },
          ]}
        >
          {currency(Math.abs(balance))}
        </Text>
        <Text style={styles.balanceLabel}>
          {due ? 'Due' : advance ? 'In advance' : 'Settled'}
        </Text>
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
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#BFDBFE', fontWeight: '800', fontSize: 15 },
  body: { flex: 1 },
  name: { color: colors.text, fontWeight: '700', fontSize: 15 },
  meta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  right: { alignItems: 'flex-end' },
  balance: { fontSize: 15, fontWeight: '800' },
  balanceLabel: { color: colors.textFaint, fontSize: 11, marginTop: 2 },
});
