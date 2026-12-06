import { Customer, LedgerEntry } from './types';

/**
 * Ledger accounting rules
 * -----------------------
 * Net Balance = Opening Balance + Total Sales - Total Payments Received
 *
 * A "Sale / Credit" entry always counts as a sale. It also counts as a payment
 * received when it is settled at the time of the sale (Cash or UPI / Bank).
 * A "Credit" payment mode sale is unpaid, so it only increases the balance.
 * A "Payment Received" entry always counts as a payment received.
 */

export const isPaymentEntry = (entry: LedgerEntry) => entry.type === 'payment';

export const isPaidAtSale = (entry: LedgerEntry) =>
  entry.type === 'sale' && entry.paymentMode !== 'credit';

export const saleAmountOf = (entry: LedgerEntry) =>
  entry.type === 'sale' ? entry.amount : 0;

export const paymentAmountOf = (entry: LedgerEntry) => {
  if (entry.type === 'payment') return entry.amount;
  if (entry.type === 'sale' && entry.paymentMode !== 'credit') return entry.amount;
  return 0;
};

export const unpaidAmountOf = (entry: LedgerEntry) =>
  entry.type === 'sale' && entry.paymentMode === 'credit' ? entry.amount : 0;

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
