export type RangeKey = 'today' | 'week' | 'month' | 'custom' | 'all';

export interface DateRange {
  key: RangeKey;
  label: string;
  /** Inclusive start date as YYYY-MM-DD */
  from: string;
  /** Inclusive end date as YYYY-MM-DD */
  to: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const toISODate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const endOfToday = () => {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
};

export const startOfWeek = () => {
  const d = startOfToday();
  const day = d.getDay();
  // Week starts on Monday
  const diff = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diff);
  return d;
};

export const startOfMonth = () => {
  const d = startOfToday();
  d.setDate(1);
  return d;
};

export const buildRange = (
  key: RangeKey,
  customFrom?: string,
  customTo?: string,
): DateRange => {
  const today = toISODate(startOfToday());
  switch (key) {
    case 'today':
      return { key, label: 'Today', from: today, to: today };
    case 'week':
      return { key, label: 'This Week', from: toISODate(startOfWeek()), to: today };
    case 'month':
      return { key, label: 'This Month', from: toISODate(startOfMonth()), to: today };
    case 'all':
      return { key, label: 'All Time', from: '1970-01-01', to: '2999-12-31' };
    case 'custom':
    default:
      return {
        key: 'custom',
        label: 'Custom Range',
        from: customFrom || today,
        to: customTo || today,
      };
  }
};

export const isWithinRange = (date: string, range: DateRange) =>
  date >= range.from && date <= range.to;

export const isValidISODate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(new Date(`${value}T00:00:00`).getTime());

export const describeRange = (range: DateRange) => {
  if (range.key === 'today') return 'Today';
  const from = new Date(`${range.from}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
  const to = new Date(`${range.to}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
  return `${from} – ${to}`;
};
