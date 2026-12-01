import type { Handler } from '../../http/context.js';
import type { Orm } from '../../db/transaction.js';
import { computeBalances, toBalanceDto } from './calculator.js';
import { readLedgerSnapshot } from './snapshot.js';
import { readStatistics } from './statistics-reader.js';
import { readMySummary } from './my-summary-reader.js';

export interface BalancesService {
  getBalances: Handler<'getBalances'>;
  getStatistics: Handler<'getStatistics'>;
  getMySummary: Handler<'getMySummary'>;
}

export function createBalancesService(db: Orm): BalancesService {
  return {
    getBalances: async (input, context) => {
      const snapshot = await readLedgerSnapshot(
        db,
        input.params.ledgerId,
        context.principal.userId,
      );
      const members = computeBalances(snapshot.members);
      return {
        data: {
          expenseTotalCents: members.reduce((s, m) => s + m.paidCents, 0n).toString(),
          members: members.map(toBalanceDto),
        },
      } as Awaited<ReturnType<Handler<'getBalances'>>>;
    },
    getStatistics: async (input, context) => ({
      data: await readStatistics(db, input.params.ledgerId, context.principal.userId),
    }),
    getMySummary: async (input, context) => ({
      data: await readMySummary(db, context.principal.userId, input.query),
    }),
  };
}
