import { and, eq, gte, inArray, isNull, lte, sql, type SQL } from 'drizzle-orm';
import {
  MAX_SUMMARY_LEDGERS,
  categorySchema,
  mySummarySchema,
  type Category,
  type LedgerStatus,
  type MySummary,
} from '@tongzhang/contracts';
import type { Orm } from '../../db/transaction.js';
import { expenseSplits, expenses, ledgerMembers, ledgers } from '../../db/schema/index.js';

const categoryOrder = categorySchema.options;

/**
 * A35: the caller's own share and payments across every ledger they are a member of
 * (personal archive included, since it never changes finances). Only active expenses dated in
 * the inclusive range count. Every figure comes from one repeatable-read, read-only snapshot.
 */
export function readMySummary(
  db: Orm,
  userId: string,
  range: { from?: string; to?: string },
): Promise<MySummary> {
  return db.transaction(
    async (tx) => {
      const filters: SQL[] = [isNull(expenses.deletedAt)];
      if (range.from) filters.push(gte(expenses.occurredOn, range.from));
      if (range.to) filters.push(lte(expenses.occurredOn, range.to));
      const active = and(...filters);

      // My split rows: one per expense I take part in.
      const sharedRows = await tx
        .select({
          ledgerId: expenses.ledgerId,
          category: expenses.category,
          total: sql<string>`sum(${expenseSplits.amountCents})`,
          count: sql<number>`count(*)::int`,
        })
        .from(expenseSplits)
        .innerJoin(expenses, eq(expenses.id, expenseSplits.expenseId))
        .innerJoin(ledgerMembers, eq(ledgerMembers.id, expenseSplits.memberId))
        .where(and(active, eq(ledgerMembers.userId, userId)))
        .groupBy(expenses.ledgerId, expenses.category);

      const paidRows = await tx
        .select({
          ledgerId: expenses.ledgerId,
          total: sql<string>`sum(${expenses.amountCents})`,
        })
        .from(expenses)
        .innerJoin(ledgerMembers, eq(ledgerMembers.id, expenses.payerMemberId))
        .where(and(active, eq(ledgerMembers.userId, userId)))
        .groupBy(expenses.ledgerId);

      const byCategory = new Map<Category, { shared: bigint; count: number }>();
      const byLedger = new Map<string, { shared: bigint; paid: bigint; count: number }>();
      const ledgerTotals = (id: string) => {
        const existing = byLedger.get(id);
        if (existing) return existing;
        const created = { shared: 0n, paid: 0n, count: 0 };
        byLedger.set(id, created);
        return created;
      };
      for (const row of sharedRows) {
        const category = row.category as Category;
        const amount = BigInt(row.total);
        const c = byCategory.get(category) ?? { shared: 0n, count: 0 };
        byCategory.set(category, { shared: c.shared + amount, count: c.count + row.count });
        const l = ledgerTotals(row.ledgerId);
        l.shared += amount;
        l.count += row.count;
      }
      for (const row of paidRows) ledgerTotals(row.ledgerId).paid += BigInt(row.total);

      const ledgerIds = [...byLedger.keys()];
      const ledgerRows = ledgerIds.length
        ? await tx
            .select({
              id: ledgers.id,
              name: ledgers.name,
              coverKey: ledgers.coverKey,
              coverImageId: ledgers.coverImageId,
              status: ledgers.status,
            })
            .from(ledgers)
            .where(inArray(ledgers.id, ledgerIds))
        : [];
      const ledgerList = ledgerRows
        .map((row) => ({ row, totals: byLedger.get(row.id)! }))
        .sort(
          (a, b) =>
            Number(b.totals.shared - a.totals.shared) ||
            Number(b.totals.paid - a.totals.paid) ||
            (a.row.id < b.row.id ? -1 : 1),
        );

      const categories = [...byCategory.entries()].sort(
        ([ca, a], [cb, b]) =>
          Number(b.shared - a.shared) || categoryOrder.indexOf(ca) - categoryOrder.indexOf(cb),
      );
      const sharedCents = categories.reduce((sum, [, c]) => sum + c.shared, 0n);
      const paidCents = [...byLedger.values()].reduce((sum, l) => sum + l.paid, 0n);

      return mySummarySchema.parse({
        sharedCents: sharedCents.toString(),
        paidCents: paidCents.toString(),
        expenseCount: categories.reduce((sum, [, c]) => sum + c.count, 0),
        categories: categories.map(([category, c]) => ({
          category,
          sharedCents: c.shared.toString(),
          expenseCount: c.count,
        })),
        ledgers: ledgerList.slice(0, MAX_SUMMARY_LEDGERS).map(({ row, totals }) => ({
          ledgerId: row.id,
          name: row.name,
          coverKey: row.coverKey as MySummary['ledgers'][number]['coverKey'],
          coverImageId: row.coverImageId,
          status: row.status as LedgerStatus,
          sharedCents: totals.shared.toString(),
          paidCents: totals.paid.toString(),
          expenseCount: totals.count,
        })),
        ledgersTruncated: ledgerList.length > MAX_SUMMARY_LEDGERS,
      });
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}
