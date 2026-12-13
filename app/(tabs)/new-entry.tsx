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
import { ScreenFade } from '@/components/ScreenFade';
import {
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
import { PaymentMode } from '@/lib/types';

export default function NewEntryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ customerId?: string }>();
  const { ready, customers, addEntry, addCustomer, balanceFor } = useLedger();

  const [customerId, setCustomerId] = useState<string>(params.customerId ?? '');
  const [date, setDate] = useState(todayISO());
  const [saleAmount, setSaleAmount] = useState('');
  const [description, setDescription] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('cash');
  const [remarks, setRemarks] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [newCustomerError, setNewCustomerError] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const sale = Number(saleAmount) || 0;
  const paid = Number(paidAmount) || 0;

  useEffect(() => {
    if (params.customerId) setCustomerId(params.customerId);
  }, [params.customerId]);

  const selectedCustomer = customers.find((c) => c.id === customerId);

  const preview = useMemo(() => {
    const previous = selectedCustomer ? balanceFor(selectedCustomer.id) : 0;
    return { previous, closing: previous + sale - paid };
  }, [selectedCustomer, balanceFor, sale, paid]);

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
    if (sale < 0 || paid < 0) next.amount = 'Amounts cannot be negative';
    else if (sale === 0 && paid === 0)
      next.amount = 'Enter a sale amount, an amount paid, or both';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (saving || saved) return;
    if (!validate()) return;
    const autoDescription =
      sale > 0 && paid > 0
        ? 'Sale + payment collected'
        : sale > 0
          ? 'Sale'
          : 'Payment received';
    setSaving(true);
    setSaveError('');
    try {
      await addEntry({
        date: date.trim(),
        customerId,
        description: description.trim() || autoDescription,
        quantity: 1,
        unitPrice: sale,
        saleAmount: sale,
        paidAmount: paid,
        paymentMode: mode,
        remarks: remarks.trim(),
      });
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        router.replace('/');
      }, 700);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save the entry');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomer = async () => {
    const name = newName.trim();
    if (!name || creatingCustomer) return;
    setCreatingCustomer(true);
    setNewCustomerError('');
    try {
      const created = await addCustomer({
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
    } catch (err) {
      setNewCustomerError(
        err instanceof Error ? err.message : 'Could not create the customer',
      );
    } finally {
      setCreatingCustomer(false);
    }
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
        <ScreenFade>
        <ScrollView
          contentContainerStyle={[styles.scroll, contentLayout]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.kicker}>JSM Ledger</Text>
            <Text style={styles.title}>New Entry</Text>
            <Text style={styles.subtitle}>
              Record a sale and any payment collected during the same visit.
            </Text>
          </View>

          <Card>
            <Field label="Select Customer" error={errors.customer}>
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
                      <Text style={styles.pickerMeta}>
                        Previous Balance: {currency(balanceFor(selectedCustomer.id))}
                      </Text>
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

            <Field label="Date" error={errors.date}>
              <Input
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                keyboardType="numbers-and-punctuation"
              />
            </Field>

            <Field
              label="Today's Sale Amount (+)"
              hint="Leave at 0 if you are only collecting a payment."
            >
              <Input
                value={saleAmount}
                onChangeText={(v) => {
                  setSaleAmount(v);
                  setErrors((e) => ({ ...e, amount: '' }));
                }}
                keyboardType="numeric"
                placeholder="0"
              />
            </Field>

            <Field label="Item / Details" hint="Optional — what was sold or the purpose.">
              <Input
                value={description}
                onChangeText={setDescription}
                placeholder="e.g. PVC Pipe 1 inch (10 pcs)"
              />
            </Field>

            <Field
              label="Amount Paid / Collected Today (-)"
              hint="Leave at 0 for a pure credit sale."
            >
              <Input
                value={paidAmount}
                onChangeText={(v) => {
                  setPaidAmount(v);
                  setErrors((e) => ({ ...e, amount: '' }));
                }}
                keyboardType="numeric"
                placeholder="0"
              />
            </Field>

            <Field label="Payment Mode">
              <Segmented
                options={[
                  { value: 'cash', label: 'Cash' },
                  { value: 'upi', label: 'UPI / Bank' },
                  { value: 'cheque', label: 'Cheque' },
                ]}
                value={mode}
                onChange={setMode}
              />
            </Field>

            {errors.amount ? <Text style={styles.error}>{errors.amount}</Text> : null}

            <Field label="Remarks">
              <Input
                value={remarks}
                onChangeText={setRemarks}
                placeholder="Optional notes, invoice refs, delivery info…"
                multiline
              />
            </Field>

            {selectedCustomer ? (
              <View style={styles.preview}>
                <Text style={styles.previewLabel}>Live Balance Preview</Text>
                <View style={styles.previewFormula}>
                  <View style={styles.previewTerm}>
                    <Text style={styles.previewTermLabel}>Previous</Text>
                    <Text style={styles.previewTermValue}>
                      {currency(preview.previous)}
                    </Text>
                  </View>
                  <Text style={styles.previewOp}>+</Text>
                  <View style={styles.previewTerm}>
                    <Text style={styles.previewTermLabel}>Sale</Text>
                    <Text style={[styles.previewTermValue, { color: colors.red }]}>
                      {currency(sale)}
                    </Text>
                  </View>
                  <Text style={styles.previewOp}>−</Text>
                  <View style={styles.previewTerm}>
                    <Text style={styles.previewTermLabel}>Paid</Text>
                    <Text style={[styles.previewTermValue, { color: colors.green }]}>
                      {currency(paid)}
                    </Text>
                  </View>
                </View>
                <View style={styles.previewResultRow}>
                  <Text style={styles.previewResultLabel}>New Closing Balance</Text>
                  <Text
                    style={[
                      styles.previewResultValue,
                      { color: preview.closing > 0 ? colors.red : colors.green },
                    ]}
                  >
                    {currency(preview.closing)}
                  </Text>
                </View>
              </View>
            ) : null}

            {saveError ? <Text style={styles.error}>{saveError}</Text> : null}

            <Button
              label={saved ? 'Saved ✓' : 'Save Entry'}
              onPress={handleSave}
              disabled={saved || saving}
              loading={saving || saved}
            />
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => router.back()}
              style={{ marginTop: spacing.sm }}
            />
          </Card>
        </ScrollView>
        </ScreenFade>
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
                const balance = balanceFor(item.id);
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
                      <Text style={styles.pickerMeta}>
                        Previous Balance: {currency(balance)}
                      </Text>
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
            {newCustomerError ? (
              <Text style={styles.error}>{newCustomerError}</Text>
            ) : null}
            <Button
              label="Create Customer"
              onPress={handleCreateCustomer}
              loading={creatingCustomer}
              disabled={creatingCustomer}
            />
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
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 6, lineHeight: 19 },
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
  error: { color: colors.danger, fontSize: 12, marginTop: -spacing.sm, marginBottom: spacing.md },
  preview: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  previewLabel: {
    color: '#BFDBFE',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
  },
  previewFormula: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewTerm: { flex: 1, alignItems: 'center' },
  previewTermLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  previewTermValue: { color: colors.text, fontSize: 14, fontWeight: '800', marginTop: 3 },
  previewOp: { color: colors.textMuted, fontSize: 16, fontWeight: '800', paddingHorizontal: spacing.xs },
  previewResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  previewResultLabel: { color: colors.text, fontSize: 13, fontWeight: '700' },
  previewResultValue: { fontSize: 20, fontWeight: '800' },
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
