import { describe, expect, it } from 'vitest';
import type { EndpointOutput } from '@tongzhang/contracts';
import { buildRecap } from '../src/features/ledgers/recap';

type Statistics = EndpointOutput<'getStatistics'>['data'];
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';

const stats: Statistics = {
  expenseTotalCents: '10000',
  expenseCount: 3,
  categories: [
    { category: 'LODGING', amountCents: '3000', expenseCount: 1, percentage: '30' },
    { category: 'DINING', amountCents: '7000', expenseCount: 2, percentage: '70' },
  ],
  dailyTrend: [
    { date: '2026-11-28', amountCents: '7000', expenseCount: 2 },
    { date: '2026-11-30', amountCents: '3000', expenseCount: 1 },
  ],
  dailyTrendTruncated: false,
  topExpenses: [
    {
      id: a,
      title: '海鲜大排档',
      amountCents: '6000',
      category: 'DINING',
      occurredOn: '2026-11-28',
      payerMemberId: a,
      payerName: '小林',
    },
  ],
  members: [
    { memberId: a, username: '小林', paidCents: '9000', sharedCents: '3334', netCents: '5666' },
    { memberId: b, username: '阿杰', paidCents: '1000', sharedCents: '3333', netCents: '-2333' },
  ],
};

describe('buildRecap', () => {
  it('derives span, per-person share, top category, payer and expense', () => {
    const recap = buildRecap(stats, 3)!;
    expect(recap.days).toBe(3);
    expect(recap.perPersonCents).toBe(3333n);
    expect(recap.topCategory).toEqual({ category: 'DINING', percentage: 70 });
    expect(recap.topPayer).toEqual({ name: '小林', paidCents: 9000n });
    expect(recap.topExpense).toEqual({ title: '海鲜大排档', amountCents: 6000n });
  });
  it('rounds the per-person share half up to the cent', () => {
    expect(buildRecap({ ...stats, expenseTotalCents: '10001' }, 2)!.perPersonCents).toBe(5001n);
  });
  it('returns nothing for a ledger without expenses', () => {
    expect(
      buildRecap(
        {
          ...stats,
          expenseCount: 0,
          expenseTotalCents: '0',
          categories: [],
          dailyTrend: [],
          topExpenses: [],
          members: [],
        },
        3,
      ),
    ).toBeNull();
  });
});
