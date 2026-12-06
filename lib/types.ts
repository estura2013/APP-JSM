export type TransactionType = 'sale' | 'payment';
export type PaymentMode = 'cash' | 'upi' | 'credit';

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
  type: TransactionType;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  paymentMode: PaymentMode;
  remarks: string;
}

export interface LedgerState {
  customers: Customer[];
  entries: LedgerEntry[];
}

export const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI / Bank' },
  { value: 'credit', label: 'Credit' },
];

export const TRANSACTION_TYPES: { value: TransactionType; label: string }[] = [
  { value: 'sale', label: 'Sale / Credit' },
  { value: 'payment', label: 'Payment Received' },
];
