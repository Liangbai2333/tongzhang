export type PeriodMode = 'week' | 'month' | 'year' | 'all';

export interface Period {
  /** Inclusive local dates; both absent for all time. */
  from?: string;
  to?: string;
  label: string;
  /** Days counted for a daily average: elapsed days of the current period, else its length. */
  days: number | null;
}

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayCount = (from: Date, to: Date) =>
  Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;

/** The period `offset` steps back (negative) from the one containing `today`. */
export function periodFor(mode: PeriodMode, offset: number, today = new Date()): Period {
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (mode === 'all') return { label: '全部时间', days: null };
  let start: Date;
  let end: Date;
  if (mode === 'week') {
    start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
  } else if (mode === 'month') {
    start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  } else {
    start = new Date(now.getFullYear() + offset, 0, 1);
    end = new Date(now.getFullYear() + offset, 11, 31);
  }
  const year = (d: Date) => (d.getFullYear() === now.getFullYear() ? '' : `${d.getFullYear()}年`);
  const label =
    mode === 'week'
      ? `${year(start)}${start.getMonth() + 1}月${start.getDate()}日 – ${end.getMonth() + 1}月${end.getDate()}日`
      : mode === 'month'
        ? `${start.getFullYear()}年${start.getMonth() + 1}月`
        : `${start.getFullYear()}年`;
  return {
    from: iso(start),
    to: iso(end),
    label,
    days: dayCount(start, end < now ? end : now),
  };
}
