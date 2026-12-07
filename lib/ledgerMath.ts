import { Customer, EntryKind, LedgerEntry } from './types';

/**
 * Ledger accounting rules
 * -----------------------
 * Net Balance = Opening Balance + Total Sales - Total Paid
 *
 * Every row can carry both a sale and a payment:
 *   saleAmount  → increases what the customer owes
 *   paidAmount  → reduces what the customer owes
 * A pure credit sale has paidAmount = 0. A pure payment has saleAmount = 0.
 */

export const saleAmountOf = (entry: LedgerEntry) => entry.saleAmount || 0;

export const paymentAmountOf = (entry: LedgerEntry) => entry.paidAmount || 0;

/** The part of this row's sale that was not paid at the same visit. */
export const unpaidAmountOf = (entry: LedgerEntry) =>
  Math.max(0, saleAmountOf(entry) - paymentAmountOf(entry));

export const entryKind = (entry: LedgerEntry): EntryKind => {
  const sale = saleAmountOf(entry) > 0;
  const paid = paymentAmountOf(entry) > 0;
  if (sale && paid) return 'both';
  if (paid) return 'payment';
  return 'sale';
};

export interface CustomerTotals {
  opening: number;
  sales: number;
  payments: number;
  balance: number;
}

export const customerTotals = (
  customer: Customer | undefined,
  entries: LedgerEntry[],
): CustomerTotals => {
  if (!customer) return { opening: 0, sales: 0, payments: 0, balance: 0 };
  let sales = 0;
  let payments = 0;
  for (const entry of entries) {
    if (entry.customerId !== customer.id) continue;
    sales += saleAmountOf(entry);
    payments += paymentAmountOf(entry);
  }
  return {
    opening: customer.openingBalance,
    sales,
    payments,
    balance: customer.openingBalance + sales - payments,
  };
};

export const ledgerTotals = (
  customers: Customer[],
  entries: LedgerEntry[],
): CustomerTotals => {
  let opening = 0;
  let sales = 0;
  let payments = 0;
  for (const entry of entries) {
    sales += saleAmountOf(entry);
    payments += paymentAmountOf(entry);
  }
  for (const customer of customers) opening += customer.openingBalance;
  return {
    opening,
    sales,
    payments,
    balance: opening + sales - payments,
  };
};

export interface StatementRow {
  entry: LedgerEntry;
  sale: number;
  paid: number;
  /** Balance owed after this entry, oldest-first. */
  runningBalance: number;
}

/**
 * Builds statement rows in chronological order with a running balance that
 * starts from the customer's opening balance.
 */
export const buildStatementRows = (
  customer: Customer | undefined,
  entries: LedgerEntry[],
): StatementRow[] => {
  if (!customer) return [];
  const sorted = entries
    .filter((e) => e.customerId === customer.id)
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let running = customer.openingBalance;
  return sorted.map((entry) => {
    const sale = saleAmountOf(entry);
    const paid = paymentAmountOf(entry);
    running = running + sale - paid;
    return { entry, sale, paid, runningBalance: running };
  });
};
