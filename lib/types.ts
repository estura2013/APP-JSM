export type PaymentMode = 'cash' | 'upi' | 'cheque';

/**
 * A single ledger row represents one visit/transaction with a customer.
 *
 * It can record a sale, a payment collected during the same visit, or both:
 *   saleAmount → added to the customer's pending balance
 *   paidAmount → subtracted from the customer's pending balance
 *
 * Net balance = Opening Balance + Σ saleAmount − Σ paidAmount
 */
export interface Customer {
  id: string;
  name: string;
  contact: string;
  address: string;
  openingBalance: number;
  notes: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  customerId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  /** Today's sale value (increases the pending balance). */
  saleAmount: number;
  /** Amount paid / collected during this visit (reduces the pending balance). */
  paidAmount: number;
  paymentMode: PaymentMode;
  remarks: string;
}

export interface LedgerState {
  customers: Customer[];
  entries: LedgerEntry[];
}

export const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI / Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
];

export const PAYMENT_MODE_LABEL: Record<PaymentMode, string> = {
  cash: 'Cash',
  upi: 'UPI / Bank',
  cheque: 'Cheque',
};

/** What a row represents, derived from its amounts. */
export type EntryKind = 'sale' | 'payment' | 'both';
