#!/usr/bin/env node
// Seeds a story-shaped demo set through the running local API (pnpm dev): four accounts and
// four ledgers covering ACTIVE, SETTLING (with an unread reminder) and SETTLED.
//
//   node scripts/seed-demo.mjs [credentialsFile]
//
// All accounts share the fixed local demo password `tongzhang` (or DEMO_PASSWORD); the emails
// and password are also written to credentialsFile (default .env.demo, git-ignored).
// Accounts must not exist yet: run against an empty dev database. Only talks to a local API,
// never a shared environment.
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const API_ORIGIN = process.env.DEMO_API_URL ?? 'http://127.0.0.1:3300';
const API = `${API_ORIGIN}/api/v1`;
const outFile = resolve(ROOT_DIR, process.argv[2] ?? '.env.demo');

if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API_ORIGIN)) {
  console.error(`[seed-demo] 只允许本机 API，收到 ${API_ORIGIN}`);
  process.exit(1);
}

async function call(method, path, token, body) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  if (method !== 'GET') headers['idempotency-key'] = randomUUID();
  const res = await fetch(API + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${JSON.stringify(json)}`);
  return json.data;
}

/** A well-known password for local demo accounts only; override with DEMO_PASSWORD. */
const password = process.env.DEMO_PASSWORD ?? 'tongzhang';
const people = [
  { key: 'me', username: '小满', email: 'xiaoman@example.test' },
  { key: 'jie', username: '阿杰', email: 'ajie@example.test' },
  { key: 'yu', username: '晓雨', email: 'xiaoyu@example.test' },
  { key: 'peng', username: '大鹏', email: 'dapeng@example.test' },
];
const token = {};
for (const p of people) {
  const r = await call('POST', '/auth/register', null, {
    username: p.username,
    email: p.email,
    password,
    acceptTerms: true,
  });
  token[p.key] = r.accessToken;
}

/** Creates a ledger, joins the others, and maps person keys to member ids. */
async function ledger(owner, name, coverKey, others) {
  const created = await call('POST', '/ledgers', token[owner], { name, coverKey });
  const id = created.ledger.id;
  for (const k of others)
    await call('POST', '/invitations/join', token[k], { code: created.invitation.code });
  const detail = await call('GET', `/ledgers/${id}`, token[owner]);
  const byName = Object.fromEntries(people.map((p) => [p.username, p.key]));
  const member = Object.fromEntries(detail.members.map((m) => [byName[m.username], m.id]));
  return { id, member };
}

/** Yuan strings to integer cents without floating-point arithmetic. */
function cents(yuan) {
  const [whole, fraction = ''] = yuan.split('.');
  return String(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2)));
}

/** split: 'all' | key[] (equal) | { shares: {key: n} } | { amounts: {key: yuan} } */
async function expense(l, payer, title, amount, category, day, split = 'all') {
  let body;
  if (split === 'all' || Array.isArray(split)) {
    const who = split === 'all' ? Object.keys(l.member) : split;
    body = { splitMode: 'EQUAL', splits: who.map((k) => ({ memberId: l.member[k] })) };
  } else if (split.shares) {
    body = {
      splitMode: 'SHARES',
      splits: Object.entries(split.shares).map(([k, shares]) => ({
        memberId: l.member[k],
        shares,
      })),
    };
  } else {
    body = {
      splitMode: 'AMOUNT',
      splits: Object.entries(split.amounts).map(([k, a]) => ({
        memberId: l.member[k],
        amountCents: cents(a),
      })),
    };
  }
  await call('POST', `/ledgers/${l.id}/expenses`, token[payer], {
    title,
    amountCents: cents(amount),
    category,
    occurredOn: day,
    payerMemberId: l.member[payer],
    ...body,
  });
}

async function startSettlement(l, owner) {
  const detail = await call('GET', `/ledgers/${l.id}`, token[owner]);
  return (
    await call('POST', `/ledgers/${l.id}/settlement`, token[owner], {
      expectedVersion: detail.version,
    })
  ).batch;
}
const keyOf = (l, memberId) => Object.keys(l.member).find((k) => l.member[k] === memberId);
const markPaid = (l, t) =>
  call(
    'POST',
    `/ledgers/${l.id}/settlement/transfers/${t.id}/paid`,
    token[keyOf(l, t.payerMemberId)],
    {},
  );

// Created oldest first, so the main trip sits on top of the home list.
// 1. Settled: a finished Friday hotpot.
const hotpot = await ledger('me', '周五火锅局', 'dining', ['jie', 'yu']);
await expense(hotpot, 'me', '海底捞', '456', 'DINING', '2026-11-13');
await expense(hotpot, 'jie', '奶茶', '54', 'DINING', '2026-11-13');
await expense(hotpot, 'yu', '打车回家', '63', 'TRANSPORT', '2026-11-13');
for (const t of (await startSettlement(hotpot, 'me')).transfers) await markPaid(hotpot, t);
await call('POST', `/ledgers/${hotpot.id}/settle`, token.me);

// 2. Settling: 阿杰's graduation dinner. 大鹏 has paid; 小满 owes and has an unread reminder.
const grad = await ledger('jie', '毕业聚餐', 'city', ['me', 'yu', 'peng']);
await expense(grad, 'jie', '包间聚餐', '1288', 'DINING', '2026-11-18');
await expense(grad, 'peng', 'KTV 欢唱', '360', 'OTHER', '2026-11-18');
await expense(grad, 'me', '毕业蛋糕', '168', 'SHOPPING', '2026-11-18');
const gradTransfers = (await startSettlement(grad, 'jie')).transfers;
for (const t of gradTransfers) {
  const payer = keyOf(grad, t.payerMemberId);
  if (payer === 'peng') await markPaid(grad, t);
  if (payer === 'me' && keyOf(grad, t.payeeMemberId) === 'jie')
    await call('POST', `/ledgers/${grad.id}/settlement/transfers/${t.id}/remind`, token.jie, {
      note: '毕业快乐！方便的时候转我就行～',
    });
}

// 3. Active, everyday: three roommates, including a by-shares split.
const home = await ledger('me', '室友日常', 'plain', ['yu', 'peng']);
await expense(home, 'yu', '11 月电费', '312.6', 'OTHER', '2026-11-05');
await expense(home, 'me', '宽带续费', '100', 'OTHER', '2026-11-06');
await expense(home, 'peng', '超市日用品', '158.4', 'SHOPPING', '2026-11-15');
await expense(home, 'me', '周末火锅食材', '236', 'DINING', '2026-11-22');
await expense(home, 'yu', '桶装水', '48', 'OTHER', '2026-11-26', {
  shares: { me: 2, yu: 1, peng: 1 },
});

// 4. Active trip with equal, partial and by-amount splits: the main demo ledger.
const trip = await ledger('me', '厦门三日游', 'city', ['jie', 'yu', 'peng']);
await expense(trip, 'me', '往返动车票', '1286', 'TRANSPORT', '2026-11-27');
await expense(trip, 'jie', '曾厝垵民宿两晚', '1680', 'LODGING', '2026-11-27');
await expense(trip, 'yu', '沙茶面早餐', '96', 'DINING', '2026-11-28');
await expense(trip, 'peng', '鼓浪屿船票', '140', 'TICKET', '2026-11-28');
await expense(trip, 'jie', '海鲜大排档', '868', 'DINING', '2026-11-28');
await expense(trip, 'peng', '环岛骑行租车', '120', 'OTHER', '2026-11-29', ['me', 'jie', 'peng']);
await expense(trip, 'yu', '伴手礼', '286', 'SHOPPING', '2026-11-29', {
  amounts: { yu: '160', me: '126' },
});

writeFileSync(
  outFile,
  [
    '# Local demo accounts (dev database only; do not commit)',
    `DEMO_PASSWORD=${password}`,
    ...people.map((p) => `DEMO_${p.key.toUpperCase()}=${p.email}  # ${p.username}`),
    '',
  ].join('\n'),
);
console.log(`[seed-demo] 已创建 4 个账号和 4 个账本，登录信息写入 ${outFile}`);
