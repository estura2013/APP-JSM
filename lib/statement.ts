import { Customer, LedgerEntry, PAYMENT_MODE_LABEL } from './types';
import { currency } from './format';
import { paymentAmountOf, saleAmountOf, CustomerTotals } from './ledgerMath';

const pad = (n: number) => String(n).padStart(2, '0');

export const formatDateShort = (isoDate: string) => {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${pad(d.getDate())} ${d.toLocaleDateString('en-IN', { month: 'short' })}`;
};

export const formatDateLong = (isoDate: string) => {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const entryLine = (entry: LedgerEntry) => {
  const sale = saleAmountOf(entry);
  const paid = paymentAmountOf(entry);
  const parts: string[] = [];
  if (sale > 0) {
    parts.push(
      paid > 0 ? `Sale ${currency(sale)}` : `Sale ${currency(sale)} (Credit)`,
    );
  }
  if (paid > 0) {
    parts.push(`Paid ${currency(paid)} (${PAYMENT_MODE_LABEL[entry.paymentMode]})`);
  }
  return parts.join(' | ');
};

/**
 * Builds a WhatsApp-friendly statement for a single customer.
 * WhatsApp renders *text* as bold, so that markup is used for headings.
 */
export const buildCustomerStatement = ({
  customer,
  totals,
  entries,
  recentCount = 10,
  asOf,
}: {
  customer: Customer;
  totals: CustomerTotals;
  entries: LedgerEntry[];
  recentCount?: number;
  asOf?: Date;
}) => {
  const balance = totals.balance;
  const recent = entries
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, recentCount);

  const lines: string[] = [];

  lines.push(`*${customer.name}*`);
  lines.push('JSM Ledger Statement');
  lines.push(`Generated: ${formatDateLong(asOf ? isoFrom(asOf) : isoToday())}`);
  if (customer.contact && customer.contact !== '—') {
    lines.push(`Contact: ${customer.contact}`);
  }
  lines.push('');

  lines.push('*Summary*');
  lines.push(`Opening Balance: ${currency(totals.opening)}`);
  lines.push(`Total Sales: ${currency(totals.sales)}`);
  lines.push(`Total Paid: ${currency(totals.payments)}`);
  lines.push(
    `*Balance Due: ${currency(Math.abs(balance))}*${
      balance > 0 ? '' : balance < 0 ? ' (in advance)' : ' (settled)'
    }`,
  );
  lines.push('');

  if (recent.length > 0) {
    lines.push(`*Recent Transactions*`);
    for (const entry of recent) {
      lines.push(
        `- ${formatDateShort(entry.date)} | ${entry.description} | ${entryLine(entry)}`,
      );
      if (entry.remarks) lines.push(`  _${entry.remarks}_`);
    }
    lines.push('');
  }

  lines.push('Thank you for your business.');
  return lines.join('\n');
};

/**
 * Builds a WhatsApp-friendly summary of the whole ledger for a date range.
 */
export const buildLedgerSummary = ({
  label,
  sales,
  payments,
  unpaid,
  outstanding,
  customers,
  entries,
  asOf,
}: {
  label: string;
  sales: number;
  payments: number;
  unpaid: number;
  outstanding: number;
  customers: { name: string; due: number }[];
  entries: LedgerEntry[];
  asOf?: Date;
}) => {
  const lines: string[] = [];
  lines.push('*JSM Ledger Summary*');
  lines.push(`Period: ${label}`);
  lines.push(`Generated: ${formatDateLong(asOf ? isoFrom(asOf) : isoToday())}`);
  lines.push('');

  lines.push('*Totals*');
  lines.push(`Total Sales: ${currency(sales)}`);
  lines.push(`Total Paid: ${currency(payments)}`);
  lines.push(`Credit / Unpaid: ${currency(unpaid)}`);
  lines.push(`*Outstanding Receivable: ${currency(outstanding)}*`);
  lines.push('');

  const dueCustomers = customers.filter((c) => c.due > 0).slice(0, 10);
  if (dueCustomers.length > 0) {
    lines.push('*Pending Payments*');
    for (const c of dueCustomers) lines.push(`- ${c.name}: ${currency(c.due)}`);
    lines.push('');
  }

  const recent = entries
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 10);
  if (recent.length > 0) {
    lines.push('*Recent Transactions*');
    for (const entry of recent) {
      lines.push(
        `- ${formatDateShort(entry.date)} | ${entry.description} | ${entryLine(entry)}`,
      );
    }
    lines.push('');
  }

  lines.push('Thank you for your business.');
  return lines.join('\n');
};

const isoFrom = (d: Date) => {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
};

const isoToday = () => isoFrom(new Date());
