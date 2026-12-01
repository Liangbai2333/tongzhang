import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { userSelfSchema } from '@tongzhang/contracts';
import { imageAssets, operationLogs } from '../src/db/schema/index.js';
import { cleanupTemporaryImages } from '../src/modules/images/cleanup.js';
import { integrationFixture, type TestAccount } from './fixtures/integration.js';
import { imageBytes, imageMultipart } from './fixtures/images.js';

let fixture: Awaited<ReturnType<typeof integrationFixture>>;
beforeEach(async () => {
  fixture = await integrationFixture();
});
afterEach(async () => {
  await fixture.close();
});

const auth = (account: TestAccount) => ({ authorization: `Bearer ${account.accessToken}` });

async function upload(account: TestAccount, kind: string, ledgerId?: string) {
  const fields: [string, string][] = [['kind', kind]];
  if (ledgerId) fields.push(['ledgerId', ledgerId]);
  const request = imageMultipart(await imageBytes('png'), 'image/png', fields);
  return fixture.app.inject({
    method: 'POST',
    url: '/api/v1/images',
    payload: request.payload,
    headers: { ...request.headers, ...auth(account) },
  });
}
const setAvatar = (account: TestAccount, imageId: string | null) =>
  fixture.app.inject({
    method: 'PUT',
    url: '/api/v1/me/avatar',
    headers: auth(account),
    payload: { imageId },
  });
const read = (account: TestAccount, id: string) =>
  fixture.app.inject({ url: `/api/v1/images/${id}`, headers: auth(account) });

describe('A36 updateAvatar', () => {
  it('binds an own AVATAR image, exposes it to ledger mates only, and survives cleanup', async () => {
    const an = await fixture.register('小安');
    const bai = await fixture.register('小白');
    const outsider = await fixture.register('小外');
    const ledgerId = await fixture.ledger(an, [bai]);

    const uploaded = await upload(an, 'AVATAR');
    expect(uploaded.statusCode).toBe(201);
    const imageId = uploaded.json().data.imageId as string;

    const res = await setAvatar(an, imageId);
    expect(res.statusCode).toBe(200);
    expect(userSelfSchema.parse(res.json().data).avatarImageId).toBe(imageId);

    // Members see it in the ledger and may read the bytes; strangers may not.
    const ledger = await fixture.app.inject({
      url: `/api/v1/ledgers/${ledgerId}`,
      headers: auth(bai),
    });
    const me = ledger.json().data.members.find((m: { userId: string }) => m.userId === an.user.id);
    expect(me.avatarImageId).toBe(imageId);
    expect((await read(an, imageId)).statusCode).toBe(200);
    expect((await read(bai, imageId)).statusCode).toBe(200);
    expect((await read(outsider, imageId)).statusCode).toBe(403);

    // A bound avatar is never a temporary upload, however old.
    await fixture.db.orm
      .update(imageAssets)
      .set({ createdAt: sql`now() - interval '25 hours'` })
      .where(eq(imageAssets.id, imageId));
    expect(await cleanupTemporaryImages(fixture.db.orm)).toBe(0);

    const audit = await fixture.db.orm
      .select()
      .from(operationLogs)
      .where(eq(operationLogs.action, 'AVATAR_UPDATED'));
    expect(audit).toHaveLength(1);

    // Clearing it releases the image to cleanup.
    expect((await setAvatar(an, null)).json().data.avatarImageId).toBeNull();
    expect(await cleanupTemporaryImages(fixture.db.orm)).toBe(1);
  });

  it("rejects someone else's image, other kinds, and avatars tied to a ledger", async () => {
    const an = await fixture.register('小安');
    const bai = await fixture.register('小白');
    const ledgerId = await fixture.ledger(an, [bai]);

    const baiAvatar = (await upload(bai, 'AVATAR')).json().data.imageId as string;
    expect((await setAvatar(an, baiAvatar)).statusCode).toBe(403);

    const receipt = (await upload(an, 'RECEIPT')).json().data.imageId as string;
    const wrongKind = await setAvatar(an, receipt);
    expect(wrongKind.statusCode).toBe(400);
    expect(wrongKind.json().error.code).toBe('IMAGE_INVALID');

    expect((await upload(an, 'AVATAR', ledgerId)).statusCode).toBe(400);
  });
});
