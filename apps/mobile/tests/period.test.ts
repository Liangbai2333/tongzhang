import { describe, expect, it } from 'vitest';
import { periodFor } from '../src/features/balances/period';

// Wednesday 2026-11-18, local time.
const today = new Date(2026, 10, 18);

describe('periodFor', () => {
  it('uses Monday-to-Sunday weeks and counts only elapsed days of the current week', () => {
    expect(periodFor('week', 0, today)).toEqual({
      from: '2026-11-16',
      to: '2026-11-22',
      label: '11月16日 – 11月22日',
      days: 3,
    });
    expect(periodFor('week', -1, today)).toMatchObject({
      from: '2026-11-09',
      to: '2026-11-15',
      days: 7,
    });
  });

  it('steps months across a year boundary with full lengths for past months', () => {
    expect(periodFor('month', 0, today)).toMatchObject({
      from: '2026-11-01',
      to: '2026-11-30',
      label: '2026年11月',
      days: 18,
    });
    expect(periodFor('month', -11, today)).toMatchObject({
      from: '2025-12-01',
      to: '2025-12-31',
      label: '2025年12月',
      days: 31,
    });
    expect(periodFor('month', -9, today)).toMatchObject({ from: '2026-02-01', to: '2026-02-28' });
  });

  it('covers whole years, and all time has no range or daily average', () => {
    expect(periodFor('year', -1, today)).toMatchObject({
      from: '2025-01-01',
      to: '2025-12-31',
      label: '2025年',
      days: 365,
    });
    expect(periodFor('all', 0, today)).toEqual({ label: '全部时间', days: null });
  });

  it('labels a week in another year with its year', () => {
    expect(periodFor('week', -46, today).label).toBe('2025年12月29日 – 1月4日');
  });
});
