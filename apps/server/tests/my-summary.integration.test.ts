import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mySummarySchema } from '@tongzhang/contracts';
import { eq } from 'drizzle-orm';
import { ledgerMembers } from '../src/db/schema/index.js';
import { integrationFixture, type TestAccount } from './fixtures/integration.js';

let fixture: Awaited<ReturnType<typeof integrationFixture>>;
beforeEach(async () => {
  fixture = await integrationFixture();
});
afterEach(async () => {
  await fixture.close();
});

const auth = (account: TestAccount) => ({ authorization: `Bearer ${account.accessToken}` });

async function memberId(ledgerId: string, account: TestAccount) {
  const rows = await fixture.db.orm
    .select()
    .from(ledgerMembers)
    .where(eq(ledgerMembers.ledgerId, ledgerId));
  return rows.find((r) => r.userId === account.user.id)!.id;
}

async function expense(
  account: TestAccount,
  ledgerId: string,
  body: { title: string; amountCents: string; category: string; occurredOn: string },
  payer: string,
  members: string[],
) {
  const res = await fixture.app.inject({
    method: 'POST',
    url: `/api/v1/ledgers/${ledgerId}/expenses`,
    headers: { ...auth(account), 'idempotency-key': randomUUID() },
    payload: {
      ...body,
      payerMemberId: payer,
      splitMode: 'EQUAL',
      splits: members.map((id) => ({ memberId: id })),
    },
  });
  expect(res.statusCode).toBe(201);
  return res.json().data.id as string;
}

const summary = (account: TestAccount | null, query = '') =>
  fixture.app.inject({
    url: `/api/v1/me/summary${query}`,
    headers: account ? auth(account) : {},
  });

describe('A35 getMySummary', () => {
  it('sums only my share and my payments across ledgers, honours the date range and soft deletes', async () => {
    const an = await fixture.register('小安');
    const bai = await fixture.register('小白');
    const outsider = await fixture.register('小外');
    const trip = await fixture.ledger(an, [bai]);
    const home = await fixture.ledger(bai, [an]);
    const other = await fixture.ledger(outsider);
    const [anTrip, baiTrip, anHome, baiHome] = await Promise.all([
      memberId(trip, an),
      memberId(trip, bai),
      memberId(home, an),
      memberId(home, bai),
    ]);

    // trip: 100.00 dinner paid by 小安, split 2 ways -> 50.00 each.
    await expense(
      an,
      trip,
      { title: '晚饭', amountCents: '10000', category: 'DINING', occurredOn: '2026-11-15' },
      anTrip,
      [anTrip, baiTrip],
    );
    // trip: taxi paid by 小白, only 小白 shares it -> not mine.
    await expense(
      bai,
      trip,
      { title: '打车', amountCents: '3000', category: 'TRANSPORT', occurredOn: '2026-11-16' },
      baiTrip,
      [baiTrip],
    );
    // home: groceries paid by 小白 in December, split 2 ways -> 小安 40.00.
    await expense(
      bai,
      home,
      { title: '超市', amountCents: '8000', category: 'SHOPPING', occurredOn: '2026-12-01' },
      baiHome,
      [anHome, baiHome],
    );
    // home: a deleted expense never counts.
    const mistake = await expense(
      an,
      home,
      { title: '记错了', amountCents: '99900', category: 'OTHER', occurredOn: '2026-11-20' },
      anHome,
      [anHome, baiHome],
    );
    const deleted = await fixture.app.inject({
      method: 'DELETE',
      url: `/api/v1/ledgers/${home}/expenses/${mistake}?version=1`,
      headers: { ...auth(an), 'idempotency-key': randomUUID() },
    });
    expect(deleted.statusCode).toBe(200);
    // Someone else's ledger never leaks in.
    const otherMember = await memberId(other, outsider);
    await expense(
      outsider,
      other,
      { title: '别人的', amountCents: '5000', category: 'DINING', occurredOn: '2026-11-15' },
      otherMember,
      [otherMember],
    );

    const all = await summary(an);
    expect(all.statusCode).toBe(200);
    const data = mySummarySchema.parse(all.json().data);
    expect(data).toMatchObject({
      sharedCents: '9000',
      paidCents: '10000',
      expenseCount: 2,
      categories: [
        { category: 'DINING', sharedCents: '5000', expenseCount: 1 },
        { category: 'SHOPPING', sharedCents: '4000', expenseCount: 1 },
      ],
      ledgersTruncated: false,
    });
    expect(data.ledgers.map((l) => [l.ledgerId, l.sharedCents, l.paidCents])).toEqual([
      [trip, '5000', '10000'],
      [home, '4000', '0'],
    ]);

    const november = mySummarySchema.parse(
      (await summary(an, '?from=2026-11-01&to=2026-11-30')).json().data,
    );
    expect(november).toMatchObject({ sharedCents: '5000', paidCents: '10000', expenseCount: 1 });
    expect(november.ledgers.map((l) => l.ledgerId)).toEqual([trip]);

    // 小白 paid the taxi for themself only: shared and paid both include it.
    const baiNov = mySummarySchema.parse(
      (await summary(bai, '?from=2026-11-01&to=2026-11-30')).json().data,
    );
    expect(baiNov).toMatchObject({ sharedCents: '8000', paidCents: '3000', expenseCount: 2 });

    const empty = mySummarySchema.parse(
      (await summary(an, '?from=2025-01-01&to=2025-01-31')).json().data,
    );
    expect(empty).toEqual({
      sharedCents: '0',
      paidCents: '0',
      expenseCount: 0,
      categories: [],
      ledgers: [],
      ledgersTruncated: false,
    });
  });

  it('rejects anonymous callers and an inverted range', async () => {
    expect((await summary(null)).statusCode).toBe(401);
    const an = await fixture.register('小安');
    expect((await summary(an, '?from=2026-12-01&to=2026-11-01')).statusCode).toBe(400);
    expect((await summary(an, '?from=2026-13-01')).statusCode).toBe(400);
  });
});
