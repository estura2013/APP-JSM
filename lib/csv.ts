import { Platform } from 'react-native';
import { Customer, LedgerEntry, PaymentMode } from './types';

const escapeCell = (value: string | number) => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

export const CSV_HEADERS = [
  'Date',
  'Customer',
  'Type',
  'Description',
  'Quantity',
  'Unit Price',
  'Total Amount',
  'Payment Mode',
  'Remarks',
] as const;

const modeLabel = (mode: PaymentMode) =>
  mode === 'upi' ? 'UPI/Bank Transfer' : mode === 'cash' ? 'Cash' : 'Credit';

export const typeLabel = (type: 'sale' | 'payment') =>
  type === 'payment' ? 'Payment Received' : 'Sale';

export const entriesToCsv = (entries: LedgerEntry[], customers: Customer[]) => {
  const nameOf = (id: string) =>
    customers.find((c) => c.id === id)?.name ?? 'Unknown customer';

  const rows = entries
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .map((entry) =>
      [
        entry.date,
        nameOf(entry.customerId),
        typeLabel(entry.type),
        entry.description,
        entry.quantity,
        entry.unitPrice,
        entry.amount,
        modeLabel(entry.paymentMode),
        entry.remarks,
      ]
        .map(escapeCell)
        .join(','),
    );

  return [CSV_HEADERS.join(','), ...rows].join('\n');
};

export const csvFileName = (label: string) => {
  const safe = label.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  return `sales-ledger-${safe || 'export'}.csv`;
};

/**
 * Downloads the CSV on web (browser download) and shares the file on native.
 */
export const exportCsv = async ({
  csv,
  fileName,
}: {
  csv: string;
  fileName: string;
}) => {
  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return 'downloaded' as const;
  }

  const { File, Paths } = await import('expo-file-system');
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(csv);

  const Sharing = await import('expo-sharing');
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: 'Export sales ledger',
      UTI: 'public.comma-separated-values-text',
    });
    return 'shared' as const;
  }

  return 'saved' as const;
};
