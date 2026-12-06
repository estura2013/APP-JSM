import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { customerTotals, CustomerTotals } from './ledgerMath';
import { Customer, LedgerEntry, LedgerState } from './types';

const STORAGE_KEY = 'sales-ledger-state-v1';

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
};

const seedCustomers: Customer[] = [
  {
    id: 'c1',
    name: 'Sharma Hardware Store',
    contact: '+91 98200 11234',
    address: 'Shop 14, Lamington Road, Mumbai',
    openingBalance: 8500,
    notes: 'Monthly billing cycle. Prefers WhatsApp invoices.',
  },
  {
    id: 'c2',
    name: 'Anand Kirana Bhandar',
    contact: '+91 99300 55678',
    address: 'Station Road, Andheri East, Mumbai',
    openingBalance: 0,
    notes: 'Weekly restock, settles by UPI on Fridays.',
  },
  {
    id: 'c3',
    name: 'Bluewave Enterprises',
    contact: '+91 90040 77812',
    address: 'Unit 7, MIDC Industrial Area, Pune',
    openingBalance: 15200,
    notes: 'Corporate account — invoices need GST details.',
  },
  {
    id: 'c4',
    name: 'Rajesh Electricals',
    contact: '+91 97654 22310',
    address: 'Market Yard, Nashik',
    openingBalance: 2400,
    notes: 'Cash customer. Always pays on delivery.',
  },
  {
    id: 'c5',
    name: 'Sunrise Foods & Beverages',
    contact: '+91 98111 45670',
    address: 'Plot 3, Vashi Industrial Estate, Navi Mumbai',
    openingBalance: 6300,
    notes: 'Slow payer — follow up after 30 days.',
  },
];

const seedEntries: LedgerEntry[] = [
  {
    id: 'e1',
    date: daysAgo(24),
    customerId: 'c1',
    type: 'sale',
    description: 'PVC Pipe 1 inch (10 pcs bundle)',
    quantity: 10,
    unitPrice: 240,
    amount: 2400,
    paymentMode: 'credit',
    remarks: 'Urgent delivery',
  },
  {
    id: 'e2',
    date: daysAgo(22),
    customerId: 'c3',
    type: 'sale',
    description: 'Copper Wire 2.5 sq mm (500m)',
    quantity: 2,
    unitPrice: 4800,
    amount: 9600,
    paymentMode: 'credit',
    remarks: 'GST invoice #BL-204',
  },
  {
    id: 'e3',
    date: daysAgo(18),
    customerId: 'c2',
    type: 'sale',
    description: 'Switchboard Accessories Box',
    quantity: 6,
    unitPrice: 1250,
    amount: 7500,
    paymentMode: 'credit',
    remarks: '',
  },
  {
    id: 'e4',
    date: daysAgo(15),
    customerId: 'c3',
    type: 'payment',
    description: 'Part payment received — UPI',
    quantity: 1,
    unitPrice: 10000,
    amount: 10000,
    paymentMode: 'upi',
    remarks: 'Ref 448219003',
  },
  {
    id: 'e5',
    date: daysAgo(12),
    customerId: 'c4',
    type: 'sale',
    description: 'LED Panel 18W',
    quantity: 12,
    unitPrice: 640,
    amount: 7680,
    paymentMode: 'cash',
    remarks: 'Paid on delivery',
  },
  {
    id: 'e6',
    date: daysAgo(10),
    customerId: 'c5',
    type: 'sale',
    description: 'Commercial Mixer Grinder 5L',
    quantity: 3,
    unitPrice: 4200,
    amount: 12600,
    paymentMode: 'credit',
    remarks: '',
  },
  {
    id: 'e7',
    date: daysAgo(8),
    customerId: 'c1',
    type: 'payment',
    description: 'Payment received — cash',
    quantity: 1,
    unitPrice: 12000,
    amount: 12000,
    paymentMode: 'cash',
    remarks: 'Collected by salesman',
  },
  {
    id: 'e8',
    date: daysAgo(6),
    customerId: 'c2',
    type: 'sale',
    description: 'Concealed Wiring Kit',
    quantity: 4,
    unitPrice: 3100,
    amount: 12400,
    paymentMode: 'credit',
    remarks: 'Split across 2 pallets',
  },
  {
    id: 'e9',
    date: daysAgo(5),
    customerId: 'c5',
    type: 'payment',
    description: 'Payment received — bank transfer',
    quantity: 1,
    unitPrice: 9000,
    amount: 9000,
    paymentMode: 'upi',
    remarks: 'NEFT ref 99812',
  },
  {
    id: 'e10',
    date: daysAgo(4),
    customerId: 'c4',
    type: 'sale',
    description: 'Ceiling Fan 1200mm',
    quantity: 8,
    unitPrice: 1850,
    amount: 14800,
    paymentMode: 'credit',
    remarks: '',
  },
  {
    id: 'e11',
    date: daysAgo(3),
    customerId: 'c3',
    type: 'sale',
    description: 'Modular Switch 6A',
    quantity: 24,
    unitPrice: 320,
    amount: 7680,
    paymentMode: 'credit',
    remarks: 'GST invoice #BL-231',
  },
  {
    id: 'e12',
    date: daysAgo(1),
    customerId: 'c1',
    type: 'sale',
    description: 'Steel Screw Pack (25mm)',
    quantity: 20,
    unitPrice: 180,
    amount: 3600,
    paymentMode: 'credit',
    remarks: '',
  },
  {
    id: 'e13',
    date: daysAgo(1),
    customerId: 'c4',
    type: 'payment',
    description: 'Payment received — cash',
    quantity: 1,
    unitPrice: 14800,
    amount: 14800,
    paymentMode: 'cash',
    remarks: 'Full settlement',
  },
];

const initialState: LedgerState = { customers: seedCustomers, entries: seedEntries };

interface LedgerContextValue {
  ready: boolean;
  customers: Customer[];
  entries: LedgerEntry[];
  addCustomer: (c: Omit<Customer, 'id'>) => Customer;
  updateCustomer: (id: string, c: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  addEntry: (e: Omit<LedgerEntry, 'id'>) => LedgerEntry;
  updateEntry: (id: string, e: Partial<LedgerEntry>) => void;
  deleteEntry: (id: string) => void;
  resetData: () => void;
  balanceFor: (customerId: string) => number;
  totalsFor: (customerId: string) => CustomerTotals;
  entriesFor: (customerId: string) => LedgerEntry[];
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LedgerState>(initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && raw) {
          const parsed = JSON.parse(raw) as LedgerState;
          if (parsed?.customers && parsed?.entries) setState(parsed);
        }
      } catch {
        // fall back to seed data
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const addCustomer = useCallback((c: Omit<Customer, 'id'>) => {
    const created: Customer = { ...c, id: uid() };
    setState((s) => ({ ...s, customers: [...s.customers, created] }));
    return created;
  }, []);

  const updateCustomer = useCallback((id: string, patch: Partial<Customer>) => {
    setState((s) => ({
      ...s,
      customers: s.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const deleteCustomer = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      customers: s.customers.filter((c) => c.id !== id),
      entries: s.entries.filter((e) => e.customerId !== id),
    }));
  }, []);

  const addEntry = useCallback((e: Omit<LedgerEntry, 'id'>) => {
    const created: LedgerEntry = { ...e, id: uid() };
    setState((s) => ({ ...s, entries: [...s.entries, created] }));
    return created;
  }, []);

  const updateEntry = useCallback((id: string, patch: Partial<LedgerEntry>) => {
    setState((s) => ({
      ...s,
      entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setState((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }));
  }, []);

  const resetData = useCallback(() => {
    setState(initialState);
  }, []);

  const entriesFor = useCallback(
    (customerId: string) =>
      state.entries
        .filter((e) => e.customerId === customerId)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [state.entries],
  );

  const totalsFor = useCallback(
    (customerId: string) =>
      customerTotals(
        state.customers.find((c) => c.id === customerId),
        state.entries,
      ),
    [state.customers, state.entries],
  );

  const balanceFor = useCallback(
    (customerId: string) => totalsFor(customerId).balance,
    [totalsFor],
  );

  const value = useMemo(
    () => ({
      ready,
      customers: state.customers,
      entries: state.entries,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addEntry,
      updateEntry,
      deleteEntry,
      resetData,
      balanceFor,
      totalsFor,
      entriesFor,
    }),
    [
      ready,
      state.customers,
      state.entries,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addEntry,
      updateEntry,
      deleteEntry,
      resetData,
      balanceFor,
      totalsFor,
      entriesFor,
    ],
  );

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger() {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error('useLedger must be used inside LedgerProvider');
  return ctx;
}
