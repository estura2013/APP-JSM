import { useRouter } from 'expo-router';
import { Filter, Plus, Search, Trash2, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { CustomerRow } from '@/components/CustomerRow';
import { useRole } from '@/components/RoleProvider';
import { ScreenFade } from '@/components/ScreenFade';
import { Button, Card, EmptyState, Field, Input } from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { currency } from '@/lib/format';
import { useLedger } from '@/lib/ledger';
import { Customer } from '@/lib/types';

type SortKey = 'due' | 'name' | 'recent';
type FilterKey = 'all' | 'due' | 'settled';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'due', label: 'Balance Due' },
  { key: 'settled', label: 'Settled' },
];

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'due', label: 'Due (high → low)' },
  { key: 'name', label: 'Name (A → Z)' },
  { key: 'recent', label: 'Most recent activity' },
];

export default function CustomersScreen() {
  const router = useRouter();
  const { ready, customers, entries, balanceFor, addCustomer, deleteCustomer } =
    useLedger();
  const { isAdmin } = useRole();

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('due');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    contact: '',
    address: '',
    openingBalance: '',
    notes: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Customer | null>(null);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    let result = customers.filter(
      (c) =>
        !term ||
        c.name.toLowerCase().includes(term) ||
        c.contact.toLowerCase().includes(term) ||
        c.address.toLowerCase().includes(term),
    );
    result = result.filter((c) => {
      const balance = balanceFor(c.id);
      if (filter === 'due') return balance > 0;
      if (filter === 'settled') return balance <= 0;
      return true;
    });
    result = [...result].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'recent') {
        const lastOf = (id: string) => {
          const list2 = entries.filter((e) => e.customerId === id);
          return list2.length ? list2[list2.length - 1].date : '';
        };
        return lastOf(b.id).localeCompare(lastOf(a.id));
      }
      return balanceFor(b.id) - balanceFor(a.id);
    });
    return result;
  }, [customers, entries, search, sort, filter, balanceFor]);

  const totals = useMemo(() => {
    const due = customers.reduce((s, c) => s + Math.max(0, balanceFor(c.id)), 0);
    const credit = customers.reduce((s, c) => s + Math.max(0, -balanceFor(c.id)), 0);
    const dueCount = customers.filter((c) => balanceFor(c.id) > 0).length;
    const settledCount = customers.length - dueCount;
    return { due, credit, dueCount, settledCount };
  }, [customers, balanceFor]);

  const submit = async () => {
    if (saving) return;
    if (!form.name.trim()) {
      setFormError('Customer name is required');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await addCustomer({
        name: form.name.trim(),
        contact: form.contact.trim() || '—',
        address: form.address.trim() || '—',
        openingBalance: Number(form.openingBalance) || 0,
        notes: form.notes.trim(),
      });
      setForm({
        name: '',
        contact: '',
        address: '',
        openingBalance: '',
        notes: '',
      });
      setAddOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not save the customer',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenFade>
      <View style={[styles.header, contentLayout]}>
        <Text style={styles.kicker}>JSM Ledger</Text>
        <Text style={styles.title}>Customers</Text>
        <Text style={styles.subtitle}>
          {customers.length} customers · {currency(totals.due)} pending ·{' '}
          {currency(totals.credit)} in advance
        </Text>
      </View>

      <View style={[styles.toolbar, contentLayout]}>
        <View style={styles.searchBox}>
          <Search color={colors.textFaint} size={16} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search customers"
            style={styles.searchInput}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <X color={colors.textMuted} size={16} />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setFilterOpen((v) => !v)}
            style={styles.filterToggle}
            accessibilityRole="button"
            accessibilityState={{ expanded: filterOpen }}
          >
            <Filter
              color={filter === 'all' ? colors.textMuted : colors.accent}
              size={15}
            />
            <Text
              style={[
                styles.filterToggleText,
                filter !== 'all' && styles.filterToggleTextActive,
              ]}
            >
              {FILTERS.find((f) => f.key === filter)?.label}
            </Text>
          </Pressable>

          {filterOpen ? (
          <View style={styles.filterChips}>
            {FILTERS.map((f) => {
              const active = filter === f.key;
              const count =
                f.key === 'all'
                  ? customers.length
                  : f.key === 'due'
                    ? totals.dueCount
                    : totals.settledCount;
              return (
                <Pressable
                  key={f.key}
                  onPress={() => {
                    setFilter(f.key);
                    setFilterOpen(false);
                  }}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                  <Text
                    style={[
                      styles.filterChipCount,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {count}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          ) : null}
        </View>

        {filter !== 'all' ? (
          <View style={styles.activeFilterRow}>
            <Text style={styles.activeFilterText}>
              Showing {FILTERS.find((f) => f.key === filter)?.label.toLowerCase()} ·{' '}
              {list.length} {list.length === 1 ? 'customer' : 'customers'}
            </Text>
            <Pressable onPress={() => setFilter('all')} hitSlop={8}>
              <Text style={styles.activeFilterClear}>Clear</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.sortRow}>
          {SORTS.map((s) => (
            <Pressable
              key={s.key}
              onPress={() => setSort(s.key)}
              style={[styles.sortChip, sort === s.key && styles.sortChipActive]}
            >
              <Text
                style={[
                  styles.sortChipText,
                  sort === s.key && styles.sortChipTextActive,
                ]}
              >
                {s.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        style={contentLayout}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View>
            <CustomerRow
              customer={item}
              balance={balanceFor(item.id)}
              onPress={() =>
                router.push({
                  pathname: '/customer/[id]',
                  params: { id: item.id },
                })
              }
            />
            {isAdmin ? (
              <Pressable
                style={styles.deleteRow}
                onPress={() => setPendingDelete(item)}
              >
                <Trash2 color={colors.textFaint} size={14} />
                <Text style={styles.deleteText}>Remove customer</Text>
              </Pressable>
            ) : null}
          </View>
        )}
        ListEmptyComponent={
          <Card>
            <EmptyState
              title={
                search
                  ? 'No matches found'
                  : filter === 'due'
                    ? 'No pending balances'
                    : filter === 'settled'
                      ? 'No settled accounts'
                      : 'No customers yet'
              }
              message={
                search
                  ? `Nothing matches “${search}”. Try a different search.`
                  : filter === 'due'
                    ? 'Every customer account is fully settled right now.'
                    : filter === 'settled'
                      ? 'No customer has a zero outstanding balance yet.'
                      : 'Add your first customer to start tracking sales and payments.'
              }
              action={
                search ? (
                  <Button label="Clear search" variant="secondary" onPress={() => setSearch('')} />
                ) : filter !== 'all' ? (
                  <Button
                    label="Show all customers"
                    variant="secondary"
                    onPress={() => setFilter('all')}
                  />
                ) : (
                  <Button label="Add customer" onPress={() => setAddOpen(true)} />
                )
              }
            />
          </Card>
        }
      />

      <Pressable style={styles.fab} onPress={() => setAddOpen(true)}>
        <Plus color={colors.white} size={24} />
      </Pressable>
      </ScreenFade>

      <Modal visible={addOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Customer</Text>
              <Pressable onPress={() => setAddOpen(false)} hitSlop={10}>
                <X color={colors.textMuted} size={22} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Field label="Customer / Business Name" error={formError}>
                <Input
                  value={form.name}
                  onChangeText={(v) => {
                    setForm((f) => ({ ...f, name: v }));
                    setFormError('');
                  }}
                  placeholder="e.g. Verma Traders"
                  autoFocus
                />
              </Field>
              <Field label="Contact Number">
                <Input
                  value={form.contact}
                  onChangeText={(v) => setForm((f) => ({ ...f, contact: v }))}
                  placeholder="+91 98765 43210"
                  keyboardType="phone-pad"
                />
              </Field>
              <Field label="Location / Address">
                <Input
                  value={form.address}
                  onChangeText={(v) => setForm((f) => ({ ...f, address: v }))}
                  placeholder="Shop, street, city"
                />
              </Field>
              <Field
                label="Opening Balance"
                hint="Amount already owed by the customer before using this ledger."
              >
                <Input
                  value={form.openingBalance}
                  onChangeText={(v) =>
                    setForm((f) => ({ ...f, openingBalance: v }))
                  }
                  keyboardType="numeric"
                  placeholder="0"
                />
              </Field>
              <Field label="Notes">
                <Input
                  value={form.notes}
                  onChangeText={(v) => setForm((f) => ({ ...f, notes: v }))}
                  placeholder="Billing preferences, GST details…"
                  multiline
                />
              </Field>
              <Button
                label="Save Customer"
                onPress={submit}
                loading={saving}
                disabled={saving}
              />
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setAddOpen(false)}
                style={{ marginTop: spacing.sm }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ConfirmDialog
        visible={pendingDelete !== null}
        title="Remove this customer?"
        message={
          pendingDelete
            ? `${pendingDelete.name} and all of their ledger entries will be permanently deleted.`
            : ''
        }
        confirmLabel="Remove Customer"
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          try {
            await deleteCustomer(pendingDelete.id);
          } finally {
            setPendingDelete(null);
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  kicker: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 2 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 6 },
  toolbar: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    flex: 1,
    backgroundColor: 'transparent',
    borderWidth: 0,
    minHeight: 20,
    padding: 0,
    paddingVertical: 12,
  },
  filterRow: { marginTop: spacing.md },
  filterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterToggleText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  filterToggleTextActive: { color: colors.accent },
  filterChips: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  activeFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
  activeFilterText: { color: '#BFDBFE', fontSize: 12, fontWeight: '600' },
  activeFilterClear: { color: colors.white, fontSize: 12, fontWeight: '800' },
  filterChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  filterChipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  filterChipTextActive: { color: '#BFDBFE' },
  filterChipCount: { color: colors.textFaint, fontSize: 11, fontWeight: '700' },
  sortRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
  sortChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sortChipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  sortChipText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  sortChipTextActive: { color: '#BFDBFE' },
  listContent: { padding: spacing.lg, paddingBottom: 160 },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.md,
    marginTop: -4,
    paddingLeft: spacing.xs,
  },
  deleteText: { color: colors.textFaint, fontSize: 12 },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: 112,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg * 1.5,
    borderTopRightRadius: radius.lg * 1.5,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
});
