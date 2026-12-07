import { Platform } from 'react-native';
import { Customer, LedgerEntry, PAYMENT_MODE_LABEL } from './types';
import { paymentAmountOf, saleAmountOf } from './ledgerMath';

const escapeCell = (value: string | number) => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

export const CSV_HEADERS = [
  'Date',
  'Customer',
  'Description',
  'Sale (+)',
  'Paid (-)',
  'Payment Mode',
  'Remarks',
] as const;

export const entriesToCsv = (entries: LedgerEntry[], customers: Customer[]) => {
  const nameOf = (id: string) =>
    customers.find((c) => c.id === id)?.name ?? 'Unknown customer';

  const rows = entries
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .map((entry) => {
      const sale = saleAmountOf(entry);
      const paid = paymentAmountOf(entry);
      return [
        entry.date,
        nameOf(entry.customerId),
        entry.description,
        sale > 0 ? sale : '',
        paid > 0 ? paid : '',
        paid > 0 ? PAYMENT_MODE_LABEL[entry.paymentMode] : 'Credit',
        entry.remarks,
      ]
        .map(escapeCell)
        .join(',');
    });

  return [CSV_HEADERS.join(','), ...rows].join('\n');
};

export const csvFileName = (label: string) => {
  const safe = label.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  return `jsm-ledger-${safe || 'export'}.csv`;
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
      dialogTitle: 'Export ledger',
      UTI: 'public.comma-separated-values-text',
    });
    return 'shared' as const;
  }

  return 'saved' as const;
};
