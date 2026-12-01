import type { Category, EndpointOutput } from '@tongzhang/contracts';

type Statistics = EndpointOutput<'getStatistics'>['data'];

export type LedgerRecap = {
  /** Calendar days from the first to the last expense, inclusive. */
  days: number;
  expenseCount: number;
  totalCents: bigint;
  /** Whole-ledger total over members, rounded half up to the cent. */
  perPersonCents: bigint;
  topCategory: { category: Category; percentage: number } | null;
  topPayer: { name: string; paidCents: bigint } | null;
  topExpense: { title: string; amountCents: bigint } | null;
};

const dayNumber = (date: string) =>
  Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86_400_000;

/** A few headline facts for a ledger, computed from A20 statistics without floats on money. */
export function buildRecap(stats: Statistics, memberCount: number): LedgerRecap | null {
  if (stats.expenseCount === 0) return null;
  const totalCents = BigInt(stats.expenseTotalCents);
  const members = BigInt(Math.max(1, memberCount));
  const trend = stats.dailyTrend;
  const days = trend.length
    ? dayNumber(trend[trend.length - 1]!.date) - dayNumber(trend[0]!.date) + 1
    : 1;
  const category = [...stats.categories].sort((a, b) =>
    BigInt(b.amountCents) > BigInt(a.amountCents)
      ? 1
      : BigInt(b.amountCents) < BigInt(a.amountCents)
        ? -1
        : 0,
  )[0];
  const payer = stats.members.reduce<Statistics['members'][number] | null>(
    (best, m) => (best === null || BigInt(m.paidCents) > BigInt(best.paidCents) ? m : best),
    null,
  );
  const expense = stats.topExpenses[0];
  return {
    days,
    expenseCount: stats.expenseCount,
    totalCents,
    perPersonCents: (totalCents * 2n + members) / (members * 2n),
    topCategory: category
      ? { category: category.category, percentage: Math.round(Number(category.percentage)) }
      : null,
    topPayer:
      payer && BigInt(payer.paidCents) > 0n
        ? { name: payer.username, paidCents: BigInt(payer.paidCents) }
        : null,
    topExpense: expense ? { title: expense.title, amountCents: BigInt(expense.amountCents) } : null,
  };
}
