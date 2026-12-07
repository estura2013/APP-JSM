import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { buildStatementRows, customerTotals, CustomerTotals, StatementRow } from './ledgerMath';
import { Customer, LedgerEntry } from './types';

type CustomerInput = Omit<Customer, 'id'>;
type EntryInput = Omit<LedgerEntry, 'id'>;

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // keep the status-based message
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

async function fetchLedger(): Promise<{ customers: Customer[]; entries: LedgerEntry[] }> {
  const [customers, entries] = await Promise.all([
    apiFetch<Customer[]>('/api/customers'),
    apiFetch<LedgerEntry[]>('/api/entries'),
  ]);
  return { customers, entries };
}

interface LedgerContextValue {
  ready: boolean;
  error: string | null;
  customers: Customer[];
  entries: LedgerEntry[];
  refresh: () => Promise<void>;
  addCustomer: (c: CustomerInput) => Promise<Customer>;
  updateCustomer: (id: string, c: Partial<CustomerInput>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  addEntry: (e: EntryInput) => Promise<LedgerEntry>;
  updateEntry: (id: string, e: Partial<EntryInput>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  balanceFor: (customerId: string) => number;
  totalsFor: (customerId: string) => CustomerTotals;
  entriesFor: (customerId: string) => LedgerEntry[];
  statementFor: (customerId: string) => StatementRow[];
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchLedger();
      setCustomers(data.customers);
      setEntries(data.entries);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the ledger');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchLedger();
        if (cancelled) return;
        setCustomers(data.customers);
        setEntries(data.entries);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not load the ledger');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    setReady(true);
    await load();
  }, [load]);

  const addCustomer = useCallback(async (input: CustomerInput) => {
    const created = await apiFetch<Customer>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setCustomers((prev) => [...prev, created]);
    return created;
  }, []);

  const updateCustomer = useCallback(
    async (id: string, patch: Partial<CustomerInput>) => {
      const updated = await apiFetch<Customer>(`/api/customers/${id}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      setCustomers((prev) => prev.map((c) => (c.id === id ? updated : c)));
    },
    [],
  );

  const deleteCustomer = useCallback(async (id: string) => {
    await apiFetch<{ ok: boolean }>(`/api/customers/${id}`, { method: 'DELETE' });
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    setEntries((prev) => prev.filter((e) => e.customerId !== id));
  }, []);

  const addEntry = useCallback(async (input: EntryInput) => {
    const created = await apiFetch<LedgerEntry>('/api/entries', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setEntries((prev) => [...prev, created]);
    return created;
  }, []);

  const updateEntry = useCallback(
    async (id: string, patch: Partial<EntryInput>) => {
      const updated = await apiFetch<LedgerEntry>(`/api/entries/${id}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      setEntries((prev) => prev.map((e) => (e.id === id ? updated : e)));
    },
    [],
  );

  const deleteEntry = useCallback(async (id: string) => {
    await apiFetch<{ ok: boolean }>(`/api/entries/${id}`, { method: 'DELETE' });
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const entriesFor = useCallback(
    (customerId: string) =>
      entries
        .filter((e) => e.customerId === customerId)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [entries],
  );

  const totalsFor = useCallback(
    (customerId: string) =>
      customerTotals(
        customers.find((c) => c.id === customerId),
        entries,
      ),
    [customers, entries],
  );

  const statementFor = useCallback(
    (customerId: string) =>
      buildStatementRows(
        customers.find((c) => c.id === customerId),
        entries,
      ),
    [customers, entries],
  );

  const balanceFor = useCallback(
    (customerId: string) => totalsFor(customerId).balance,
    [totalsFor],
  );

  const value = useMemo(
    () => ({
      ready,
      error,
      customers,
      entries,
      refresh,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addEntry,
      updateEntry,
      deleteEntry,
      balanceFor,
      totalsFor,
      entriesFor,
      statementFor,
    }),
    [
      ready,
      error,
      customers,
      entries,
      refresh,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addEntry,
      updateEntry,
      deleteEntry,
      balanceFor,
      totalsFor,
      entriesFor,
      statementFor,
    ],
  );

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger() {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error('useLedger must be used inside LedgerProvider');
  return ctx;
}
