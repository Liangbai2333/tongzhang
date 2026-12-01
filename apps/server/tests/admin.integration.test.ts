import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  adminAuditLogsResponseSchema,
  adminExpensesResponseSchema,
  adminImageCleanupResponseSchema,
  adminImagesResponseSchema,
  adminLedgerDetailResponseSchema,
  adminLedgersResponseSchema,
  adminMeResponseSchema,
  adminOverviewResponseSchema,
  adminRevokeSessionResponseSchema,
  adminSettlementsResponseSchema,
  adminUserSessionsResponseSchema,
  adminUsersResponseSchema,
  errorResponseSchema,
} from '@tongzhang/contracts';
import { integrationFixture } from './fixtures/integration.js';
import { imageBytes, imageMultipart } from './fixtures/images.js';

let fixture: Awaited<ReturnType<typeof integrationFixture>> | null = null;
afterEach(async () => {
  if (fixture) {
    await fixture.close();
    fixture = null;
  }
});

describe('admin API integration', () => {
  it('enforces admin whitelist (403 for non-admin) and serves global operations views for admins', async () => {
    const adminUserIds = new Set<string>();
    fixture = await integrationFixture({ adminUserIds });

    const admin = await fixture.register('超级管理员');
    adminUserIds.add(admin.user.id);
    const member = await fixture.register('普通同学');

    // Non-admin is denied with 403
    const denied = await fixture.app.inject({
      url: '/api/v1/admin/overview',
      headers: { authorization: `Bearer ${member.accessToken}` },
    });
    expect(denied.statusCode).toBe(403);
    expect(errorResponseSchema.parse(denied.json()).error.code).toBe('FORBIDDEN');

    // Admin verifies identity
    const meRes = await fixture.app.inject({
      url: '/api/v1/admin/me',
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(meRes.statusCode).toBe(200);
    expect(adminMeResponseSchema.parse(meRes.json()).data.user.email).toBe(admin.user.email);

    // Create a ledger, add member & an expense via real endpoints
    const createLedgerRes = await fixture.app.inject({
      method: 'POST',
      url: '/api/v1/ledgers',
      headers: {
        authorization: `Bearer ${member.accessToken}`,
        'idempotency-key': randomUUID(),
      },
      payload: { name: '运营验收账本', coverKey: 'mountain' },
    });
    expect(createLedgerRes.statusCode).toBe(201);
    const ledgerId = createLedgerRes.json().data.ledger.id as string;

    const membersRes = await fixture.app.inject({
      url: `/api/v1/ledgers/${ledgerId}/members`,
      headers: { authorization: `Bearer ${member.accessToken}` },
    });
    const memberId = membersRes.json().data[0].id as string;

    const expenseRes = await fixture.app.inject({
      method: 'POST',
      url: `/api/v1/ledgers/${ledgerId}/expenses`,
      headers: {
        authorization: `Bearer ${member.accessToken}`,
        'idempotency-key': randomUUID(),
      },
      payload: {
        title: '鼓山门票',
        amountCents: '12000',
        category: 'TICKET',
        occurredOn: '2026-11-20',
        payerMemberId: memberId,
        splitMode: 'EQUAL',
        splits: [{ memberId }],
      },
    });
    expect(expenseRes.statusCode).toBe(201);

    // Overview
    const overviewRes = await fixture.app.inject({
      url: '/api/v1/admin/overview',
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(overviewRes.statusCode).toBe(200);
    const overview = adminOverviewResponseSchema.parse(overviewRes.json()).data;
    expect(overview.users.total).toBeGreaterThanOrEqual(2);
    expect(overview.ledgers.total).toBeGreaterThanOrEqual(1);
    expect(BigInt(overview.expenses.totalAmountCents)).toBeGreaterThanOrEqual(12000n);

    // Users & Sessions & Revoke
    const usersRes = await fixture.app.inject({
      url: `/api/v1/admin/users?q=${encodeURIComponent(member.user.email)}`,
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(usersRes.statusCode).toBe(200);
    const usersList = adminUsersResponseSchema.parse(usersRes.json());
    expect(usersList.data).toHaveLength(1);
    expect(usersList.data[0]?.id).toBe(member.user.id);

    const sessionsRes = await fixture.app.inject({
      url: `/api/v1/admin/users/${member.user.id}/sessions`,
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(sessionsRes.statusCode).toBe(200);
    const sessions = adminUserSessionsResponseSchema.parse(sessionsRes.json()).data;
    expect(sessions.length).toBeGreaterThanOrEqual(1);
    const activeSession = sessions.find((s) => s.status === 'ACTIVE')!;
    expect(activeSession).toBeTruthy();

    const revokeRes = await fixture.app.inject({
      method: 'POST',
      url: `/api/v1/admin/sessions/${activeSession.id}/revoke`,
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(revokeRes.statusCode).toBe(200);
    expect(adminRevokeSessionResponseSchema.parse(revokeRes.json()).data.revoked).toBe(true);

    // Revoked user session is immediately rejected
    const afterRevoke = await fixture.app.inject({
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${member.accessToken}` },
    });
    expect(afterRevoke.statusCode).toBe(401);

    // Ledgers list & detail
    const ledgersRes = await fixture.app.inject({
      url: `/api/v1/admin/ledgers?q=${encodeURIComponent('运营验收账本')}`,
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(ledgersRes.statusCode).toBe(200);
    const ledgersList = adminLedgersResponseSchema.parse(ledgersRes.json());
    expect(ledgersList.data.some((l) => l.id === ledgerId)).toBe(true);

    const detailRes = await fixture.app.inject({
      url: `/api/v1/admin/ledgers/${ledgerId}`,
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(detailRes.statusCode).toBe(200);
    const detail = adminLedgerDetailResponseSchema.parse(detailRes.json()).data;
    expect(detail.ledger.expenseTotalCents).toBe('12000');
    expect(detail.recentExpenses[0]?.title).toBe('鼓山门票');

    // Expenses list
    const expensesRes = await fixture.app.inject({
      url: `/api/v1/admin/expenses?ledgerId=${ledgerId}&category=TICKET`,
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(expensesRes.statusCode).toBe(200);
    expect(adminExpensesResponseSchema.parse(expensesRes.json()).data).toHaveLength(1);

    // Settlements, Images, Cleanup, Audit logs
    const settlementsRes = await fixture.app.inject({
      url: '/api/v1/admin/settlements',
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(settlementsRes.statusCode).toBe(200);
    adminSettlementsResponseSchema.parse(settlementsRes.json());

    const imagesRes = await fixture.app.inject({
      url: '/api/v1/admin/images',
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(imagesRes.statusCode).toBe(200);
    adminImagesResponseSchema.parse(imagesRes.json());

    const cleanupRes = await fixture.app.inject({
      method: 'POST',
      url: '/api/v1/admin/images/cleanup',
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(cleanupRes.statusCode).toBe(200);
    adminImageCleanupResponseSchema.parse(cleanupRes.json());

    const auditRes = await fixture.app.inject({
      url: '/api/v1/admin/audit-logs?action=ADMIN_SESSION_REVOKE',
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(auditRes.statusCode).toBe(200);
    const auditLogs = adminAuditLogsResponseSchema.parse(auditRes.json()).data;
    expect(auditLogs.some((log) => log.targetId === activeSession.id)).toBe(true);
  });

  it('grants admin by user id only, and audits every admin image view', async () => {
    const adminUserIds = new Set<string>();
    fixture = await integrationFixture({ adminUserIds });
    const admin = await fixture.register('运营管理员');
    adminUserIds.add(admin.user.id);
    // Another account cannot become admin by matching anything but the whitelisted id.
    const other = await fixture.register('运营管理员');
    const denied = await fixture.app.inject({
      url: '/api/v1/admin/me',
      headers: { authorization: `Bearer ${other.accessToken}` },
    });
    expect(denied.statusCode).toBe(403);

    const upload = imageMultipart(await imageBytes('png'), 'image/png', [['kind', 'RECEIPT']]);
    const uploaded = await fixture.app.inject({
      method: 'POST',
      url: '/api/v1/images',
      payload: upload.payload,
      headers: { ...upload.headers, authorization: `Bearer ${other.accessToken}` },
    });
    const imageId = uploaded.json().data.imageId as string;

    const view = await fixture.app.inject({
      url: `/api/v1/admin/images/${imageId}`,
      headers: { authorization: `Bearer ${admin.accessToken}` },
    });
    expect(view.statusCode).toBe(200);
    expect(view.headers['content-type']).toBe('image/png');

    const audit = adminAuditLogsResponseSchema.parse(
      (
        await fixture.app.inject({
          url: '/api/v1/admin/audit-logs?action=ADMIN_IMAGE_VIEW',
          headers: { authorization: `Bearer ${admin.accessToken}` },
        })
      ).json(),
    ).data;
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actorUserId: admin.user.id, targetId: imageId });
    expect(audit[0]!.details).toMatchObject({ kind: 'RECEIPT', ownerUserId: other.user.id });
  });
});
