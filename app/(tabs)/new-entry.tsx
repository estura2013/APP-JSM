import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  LoadingState,
  Segmented,
} from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { currency, initials, todayISO } from '@/lib/format';
import { useLedger } from '@/lib/ledger';
import { PaymentMode, TransactionType } from '@/lib/types';

export default function NewEntryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string; customerId?: string }>();
  const { ready, customers, addEntry, addCustomer, balanceFor } = useLedger();

  const [type, setType] = useState<TransactionType>(
    params.type === 'payment' ? 'payment' : 'sale',
  );
  const [customerId, setCustomerId] = useState<string>(params.customerId ?? '');
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [amountTouched, setAmountTouched] = useState(false);
  const [mode, setMode] = useState<PaymentMode>('credit');
  const [remarks, setRemarks] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [saved, setSaved] = useState(false);

  const qty = Number(quantity) || 0;
  const price = Number(unitPrice) || 0;
  const computedTotal = qty * price;
  const effectiveAmount =
    type === 'payment'
      ? Number(amount) || 0
      : amountTouched
        ? Number(amount) || 0
        : computedTotal;

  useEffect(() => {
    if (params.customerId) setCustomerId(params.customerId);
    if (params.type === 'payment' || params.type === 'sale') {
      setType(params.type);
      setMode(params.type === 'payment' ? 'cash' : 'credit');
    }
  }, [params.customerId, params.type]);

  const selectedCustomer = customers.find((c) => c.id === customerId);

  const preview = useMemo(() => {
    const current = selectedCustomer ? balanceFor(selectedCustomer.id) : 0;
    const delta = type === 'payment' ? -effectiveAmount : effectiveAmount;
    return { current, after: current + delta };
  }, [selectedCustomer, balanceFor, type, effectiveAmount]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.contact.toLowerCase().includes(term) ||
        c.address.toLowerCase().includes(term),
    );
  }, [customers, search]);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!customerId) next.customer = 'Select a customer';
    if (!date.trim()) next.date = 'Date is required';
    if (!description.trim()) next.description = 'Add an item or description';
    if (effectiveAmount <= 0)
      next.amount =
        type === 'payment'
          ? 'Enter the amount received'
          : 'Enter a total above zero';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    addEntry({
      date: date.trim(),
      customerId,
      type,
      description: description.trim(),
      quantity: type === 'sale' ? qty : 1,
      unitPrice: type === 'sale' ? price : effectiveAmount,
      amount: effectiveAmount,
      paymentMode: mode,
      remarks: remarks.trim(),
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      router.replace('/');
    }, 700);
  };

  const handleCreateCustomer = () => {
    const name = newName.trim();
    if (!name) return;
    const created = addCustomer({
      name,
      contact: newContact.trim() || '—',
      address: '—',
      openingBalance: 0,
      notes: '',
    });
    setCustomerId(created.id);
    setNewName('');
    setNewContact('');
    setNewCustomerOpen(false);
    setPickerOpen(false);
  };

  if (!ready) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <LoadingState label="Preparing entry form…" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, contentLayout]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.kicker}>Sales Ledger</Text>
            <Text style={styles.title}>New Entry</Text>
            <Text style={styles.subtitle}>
              Book a sale or record a payment received from a customer.
            </Text>
          </View>

          <Card>
            <Field label="Transaction Type">
              <Segmented
                options={[
                  { value: 'sale', label: 'Sale / Credit' },
                  { value: 'payment', label: 'Payment Received' },
                ]}
                value={type}
                onChange={(v) => {
                  setType(v);
                  setMode(v === 'payment' ? 'cash' : 'credit');
                }}
              />
            </Field>

            <Field label="Date" error={errors.date}>
              <Input
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                keyboardType="numbers-and-punctuation"
              />
            </Field>

            <Field label="Customer" error={errors.customer}>
              <Pressable
                onPress={() => setPickerOpen(true)}
                style={styles.pickerTrigger}
              >
                {selectedCustomer ? (
                  <View style={styles.pickerRow}>
                    <View style={styles.pickerAvatar}>
                      <Text style={styles.pickerAvatarText}>
                        {initials(selectedCustomer.name)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerName}>{selectedCustomer.name}</Text>
                      <Text style={styles.pickerMeta}>{selectedCustomer.contact}</Text>
                    </View>
                    <ChevronDown color={colors.textMuted} size={18} />
                  </View>
                ) : (
                  <View style={styles.pickerRow}>
                    <Text style={styles.pickerPlaceholder}>Select a customer…</Text>
                    <ChevronDown color={colors.textMuted} size={18} />
                  </View>
                )}
              </Pressable>
            </Field>

            <Field
              label="Item / Description"
              error={errors.description}
              hint={
                type === 'payment'
                  ? 'e.g. Part payment received against invoice #21'
                  : 'e.g. PVC Pipe 1 inch (10 pcs bundle)'
              }
            >
              <Input
                value={description}
                onChangeText={setDescription}
                placeholder="Describe the item or transaction"
              />
            </Field>

            {type === 'sale' ? (
              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Field label="Quantity">
                    <Input
                      value={quantity}
                      onChangeText={(v) => {
                        setQuantity(v);
                        setAmountTouched(false);
                      }}
                      keyboardType="numeric"
                      placeholder="1"
                    />
                  </Field>
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Unit Price">
                    <Input
                      value={unitPrice}
                      onChangeText={(v) => {
                        setUnitPrice(v);
                        setAmountTouched(false);
                      }}
                      keyboardType="numeric"
                      placeholder="0"
                    />
                  </Field>
                </View>
              </View>
            ) : null}

            {type === 'sale' ? (
              <View style={styles.calcStrip}>
                <Text style={styles.calcText}>
                  {quantity || '0'} × {unitPrice || '0'} ={' '}
                  <Text style={styles.calcResult}>{currency(effectiveAmount)}</Text>
                </Text>
                <Text style={styles.calcHint}>
                  {amountTouched
                    ? 'Manually overridden — edit quantity or unit price to recalculate'
                    : 'Updates automatically as you type'}
                </Text>
              </View>
            ) : null}

            <Field
              label={type === 'payment' ? 'Amount Received' : 'Total Amount'}
              error={errors.amount}
              hint={
                type === 'payment'
                  ? 'Amount received against the outstanding balance.'
                  : 'Auto-calculated from quantity × unit price. Tap to override.'
              }
            >
              <Input
                value={
                  type === 'payment'
                    ? amount
                    : amountTouched
                      ? amount
                      : String(effectiveAmount || 0)
                }
                onChangeText={(v) => {
                  setAmountTouched(true);
                  setAmount(v);
                }}
                keyboardType="numeric"
                placeholder="0"
              />
            </Field>

            {selectedCustomer ? (
              <View style={styles.balancePreview}>
                <View style={styles.balancePreviewCol}>
                  <Text style={styles.balancePreviewLabel}>Current balance</Text>
                  <Text
                    style={[
                      styles.balancePreviewValue,
                      { color: preview.current > 0 ? colors.red : colors.green },
                    ]}
                  >
                    {currency(Math.abs(preview.current))}
                  </Text>
                </View>
                <View style={styles.balancePreviewArrow}>
                  <Text style={styles.balancePreviewArrowText}>→</Text>
                </View>
                <View style={styles.balancePreviewCol}>
                  <Text style={styles.balancePreviewLabel}>After this entry</Text>
                  <Text
                    style={[
                      styles.balancePreviewValue,
                      { color: preview.after > 0 ? colors.red : colors.green },
                    ]}
                  >
                    {currency(Math.abs(preview.after))}
                  </Text>
                </View>
              </View>
            ) : null}

            <Field label="Payment Mode">
              <Segmented
                options={[
                  { value: 'cash', label: 'Cash' },
                  { value: 'upi', label: 'UPI / Bank' },
                  { value: 'credit', label: 'Credit' },
                ]}
                value={mode}
                onChange={setMode}
              />
            </Field>

            {mode === 'credit' && type === 'sale' ? (
              <View style={styles.notice}>
                <Badge label="Unpaid" tone="red" />
                <Text style={styles.noticeText}>
                  Credit sales increase the customer&apos;s pending receivable.
                </Text>
              </View>
            ) : null}

            <Field label="Remarks">
              <Input
                value={remarks}
                onChangeText={setRemarks}
                placeholder="Optional notes, invoice refs, delivery info…"
                multiline
              />
            </Field>

            <Button
              label={saved ? 'Saved ✓' : 'Save Entry'}
              onPress={handleSave}
              disabled={saved}
              loading={saved}
            />
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => router.back()}
              style={{ marginTop: spacing.sm }}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={pickerOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Customer</Text>
              <Pressable onPress={() => setPickerOpen(false)} hitSlop={10}>
                <X color={colors.textMuted} size={22} />
              </Pressable>
            </View>
            <View style={styles.searchBox}>
              <Search color={colors.textFaint} size={16} />
              <Input
                value={search}
                onChangeText={setSearch}
                placeholder="Search by name, phone or address"
                style={{ flex: 1, backgroundColor: 'transparent', borderWidth: 0, minHeight: 20, padding: 0 }}
              />
            </View>
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 340 }}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const active = item.id === customerId;
                return (
                  <Pressable
                    onPress={() => {
                      setCustomerId(item.id);
                      setPickerOpen(false);
                    }}
                    style={[styles.customerOption, active && styles.customerOptionActive]}
                  >
                    <View style={styles.pickerAvatar}>
                      <Text style={styles.pickerAvatarText}>{initials(item.name)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerName}>{item.name}</Text>
                      <Text style={styles.pickerMeta}>{item.contact}</Text>
                    </View>
                    {active ? <Check color={colors.accent} size={18} /> : null}
                  </Pressable>
                );
              }}
              ListEmptyComponent={
                <Text style={styles.emptyList}>No customers match “{search}”.</Text>
              }
              ListFooterComponent={
                <Button
                  label="+ Add New Customer"
                  variant="secondary"
                  onPress={() => {
                    setNewCustomerOpen(true);
                  }}
                  style={{ marginTop: spacing.md }}
                />
              }
            />
          </View>
        </View>
      </Modal>

      <Modal visible={newCustomerOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Customer</Text>
              <Pressable onPress={() => setNewCustomerOpen(false)} hitSlop={10}>
                <X color={colors.textMuted} size={22} />
              </Pressable>
            </View>
            <Field label="Customer / Business Name">
              <Input
                value={newName}
                onChangeText={setNewName}
                placeholder="e.g. Verma Traders"
                autoFocus
              />
            </Field>
            <Field label="Contact Number">
              <Input
                value={newContact}
                onChangeText={setNewContact}
                placeholder="+91 98765 43210"
                keyboardType="phone-pad"
              />
            </Field>
            <Button label="Create Customer" onPress={handleCreateCustomer} />
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => setNewCustomerOpen(false)}
              style={{ marginTop: spacing.sm }}
            />
          </View>
        </View>
      </Modal>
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
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 6, lineHeight: 19 },
  row2: { flexDirection: 'row', gap: spacing.md },
  pickerTrigger: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 56,
    justifyContent: 'center',
  },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pickerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerAvatarText: { color: '#BFDBFE', fontWeight: '800', fontSize: 12 },
  pickerName: { color: colors.text, fontWeight: '700', fontSize: 14 },
  pickerMeta: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  pickerPlaceholder: { color: colors.textFaint, fontSize: 15, flex: 1 },
  calcStrip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  calcText: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  calcResult: { color: colors.text, fontWeight: '800' },
  calcHint: { color: colors.textFaint, fontSize: 11, marginTop: 4 },
  balancePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  balancePreviewCol: { flex: 1 },
  balancePreviewLabel: {
    color: colors.textFaint,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  balancePreviewValue: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  balancePreviewArrow: { paddingHorizontal: spacing.sm },
  balancePreviewArrowText: { color: colors.textFaint, fontSize: 16, fontWeight: '700' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.redSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  noticeText: { color: colors.textMuted, fontSize: 12, flex: 1, lineHeight: 17 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg * 1.5,
    borderTopRightRadius: radius.lg * 1.5,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  customerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  customerOptionActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  emptyList: {
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.lg,
    fontSize: 13,
  },
});
