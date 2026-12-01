import { and, desc, eq, gte, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import type {
  AdminAuditLogItem,
  AdminExpenseItem,
  AdminImageItem,
  AdminLedgerDetail,
  AdminLedgerItem,
  AdminMe,
  AdminOverview,
  AdminPagination,
  AdminSessionItem,
  AdminSettlementBatchItem,
  AdminSettlementTransferItem,
  AdminUserItem,
  Category,
  LedgerStatus,
} from '@tongzhang/contracts';
import { appendAudit } from '../../db/audit.js';
import {
  authSessions,
  expenseImages,
  expenses,
  expenseSplits,
  imageAssets,
  invitations,
  ledgerMembers,
  ledgers,
  notifications,
  operationLogs,
  settlementBatches,
  settlementTransfers,
  users,
} from '../../db/schema/index.js';
import { withTransaction, type Orm } from '../../db/transaction.js';
import { AppError } from '../../http/errors.js';
import { cleanupTemporaryImages } from '../images/index.js';
import { toUserSelf } from '../profile/index.js';

function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function makePagination(page: number, pageSize: number, total: number): AdminPagination {
  return { page, pageSize, total };
}

function asCategory(value: string): Category {
  return value as Category;
}

function asLedgerStatus(value: string): LedgerStatus {
  return value as LedgerStatus;
}

function asSplitMode(value: string): 'EQUAL' | 'SHARES' | 'AMOUNT' {
  return value as 'EQUAL' | 'SHARES' | 'AMOUNT';
}

function asImageKind(value: string): 'COVER' | 'RECEIPT' | 'AVATAR' {
  return value as 'COVER' | 'RECEIPT' | 'AVATAR';
}

function asImageMime(value: string): 'image/jpeg' | 'image/png' {
  return value as 'image/jpeg' | 'image/png';
}

function asCoverKey(value: string | null): 'mountain' | 'dining' | 'city' | 'plain' | null {
  return value as 'mountain' | 'dining' | 'city' | 'plain' | null;
}

function asDetailsObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export interface AdminService {
  assertAdmin(userId: string): Promise<AdminMe>;
  getOverview(): Promise<AdminOverview>;
  listUsers(query: {
    page: number;
    pageSize: number;
    q?: string;
  }): Promise<{ data: AdminUserItem[]; pagination: AdminPagination }>;
  listUserSessions(userId: string): Promise<AdminSessionItem[]>;
  revokeSession(
    sessionId: string,
    actorUserId: string,
    requestId: string,
  ): Promise<{ sessionId: string; revoked: boolean }>;
  revokeAllUserSessions(
    userId: string,
    actorUserId: string,
    requestId: string,
  ): Promise<{ userId: string; revokedCount: number }>;
  listLedgers(query: {
    page: number;
    pageSize: number;
    q?: string;
    status: 'ALL' | 'ACTIVE' | 'SETTLING' | 'SETTLED';
  }): Promise<{ data: AdminLedgerItem[]; pagination: AdminPagination }>;
  getLedgerDetail(ledgerId: string): Promise<AdminLedgerDetail>;
  listExpenses(query: {
    page: number;
    pageSize: number;
    q?: string;
    ledgerId?: string;
    category: 'ALL' | Category;
    splitMode: 'ALL' | 'EQUAL' | 'SHARES' | 'AMOUNT';
    includeDeleted: 'true' | 'false';
  }): Promise<{ data: AdminExpenseItem[]; pagination: AdminPagination }>;
  listSettlements(query: {
    page: number;
    pageSize: number;
    q?: string;
    status: 'ALL' | 'SETTLING' | 'SETTLED';
  }): Promise<{ data: AdminSettlementBatchItem[]; pagination: AdminPagination }>;
  listAuditLogs(query: {
    page: number;
    pageSize: number;
    q?: string;
    action?: string;
    ledgerId?: string;
  }): Promise<{ data: AdminAuditLogItem[]; pagination: AdminPagination }>;
  listImages(query: {
    page: number;
    pageSize: number;
    kind: 'ALL' | 'COVER' | 'RECEIPT' | 'AVATAR';
    bound: 'ALL' | 'BOUND' | 'UNBOUND';
  }): Promise<{ data: AdminImageItem[]; pagination: AdminPagination }>;
  /** Bypasses ledger membership, so every view is written to the audit log. */
  getImageBinary(
    imageId: string,
    actorUserId: string,
    requestId: string,
  ): Promise<{ content: Uint8Array; mimeType: string }>;
  cleanupImages(actorUserId: string, requestId: string): Promise<{ deletedCount: number }>;
}

export function createAdminService(db: Orm, adminUserIds: ReadonlySet<string>): AdminService {
  const isAdmin = (userId: string) => adminUserIds.has(userId.toLowerCase());

  async function mapAuditRows(
    rows: Array<{
      id: string;
      actorUserId: string;
      actorName: string;
      actorEmail: string;
      ledgerId: string | null;
      ledgerName: string | null;
      action: string;
      targetType: string;
      targetId: string | null;
      requestId: string;
      details: unknown;
      createdAt: Date;
    }>,
  ): Promise<AdminAuditLogItem[]> {
    return rows.map((row) => ({
      id: row.id,
      actorUserId: row.actorUserId,
      actorName: row.actorName,
      actorEmail: row.actorEmail,
      ledgerId: row.ledgerId,
      ledgerName: row.ledgerName,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      requestId: row.requestId,
      details: asDetailsObject(row.details),
      createdAt: row.createdAt.toISOString(),
    }));
  }

  return {
    async assertAdmin(userId) {
      const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (!user || !isAdmin(user.id)) {
        throw new AppError('FORBIDDEN', '无管理员权限，请联系系统管理员配置 ADMIN_USER_IDS', 403);
      }
      return { user: toUserSelf(user), isAdmin: true };
    },

    async getOverview() {
      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const fourteenDaysAgoDate = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      const [
        [userStats],
        [sessionStats],
        ledgerStatusRows,
        [expenseStats],
        [batchStats],
        transferStatusRows,
        imageStatsRows,
        [unboundStats],
        [notifStats],
        categoryRows,
        dailyRows,
        recentAuditRows,
      ] = await Promise.all([
        db
          .select({
            total: sql<number>`count(*)::int`,
            newLast7Days: sql<number>`count(*) filter (where ${users.createdAt} >= ${sevenDaysAgo})::int`,
          })
          .from(users),
        db
          .select({
            activeSessions: sql<number>`count(*)::int`,
          })
          .from(authSessions)
          .where(and(isNull(authSessions.revokedAt), gte(authSessions.expiresAt, now))),
        db
          .select({
            status: ledgers.status,
            count: sql<number>`count(*)::int`,
          })
          .from(ledgers)
          .groupBy(ledgers.status),
        db
          .select({
            totalCount: sql<number>`count(*)::int`,
            totalAmountCents: sql<string>`coalesce(sum(${expenses.amountCents}), 0)::bigint::text`,
          })
          .from(expenses)
          .where(isNull(expenses.deletedAt)),
        db
          .select({
            batchCount: sql<number>`count(*)::int`,
          })
          .from(settlementBatches),
        db
          .select({
            status: settlementTransfers.status,
            count: sql<number>`count(*)::int`,
            amountCents: sql<string>`coalesce(sum(${settlementTransfers.amountCents}), 0)::bigint::text`,
          })
          .from(settlementTransfers)
          .groupBy(settlementTransfers.status),
        db
          .select({
            kind: imageAssets.kind,
            count: sql<number>`count(*)::int`,
            bytes: sql<string>`coalesce(sum(${imageAssets.byteSize}), 0)::bigint::text`,
          })
          .from(imageAssets)
          .groupBy(imageAssets.kind),
        db
          .select({
            unboundCount: sql<number>`count(*) filter (where
              ${imageAssets.ledgerId} is null
              and not exists (select 1 from ledgers l where l.cover_image_id = ${imageAssets.id})
              and not exists (select 1 from users u where u.avatar_image_id = ${imageAssets.id})
              and not exists (select 1 from expense_images ei where ei.image_id = ${imageAssets.id})
            )::int`,
            unboundCleanableCount: sql<number>`count(*) filter (where
              ${imageAssets.ledgerId} is null
              and ${imageAssets.createdAt} < now() - interval '24 hours'
              and not exists (select 1 from ledgers l where l.cover_image_id = ${imageAssets.id})
              and not exists (select 1 from users u where u.avatar_image_id = ${imageAssets.id})
              and not exists (select 1 from expense_images ei where ei.image_id = ${imageAssets.id})
            )::int`,
          })
          .from(imageAssets),
        db
          .select({
            totalCount: sql<number>`count(*)::int`,
            unreadCount: sql<number>`count(*) filter (where ${notifications.readAt} is null)::int`,
          })
          .from(notifications),
        db
          .select({
            category: expenses.category,
            expenseCount: sql<number>`count(*)::int`,
            amountCents: sql<string>`coalesce(sum(${expenses.amountCents}), 0)::bigint::text`,
          })
          .from(expenses)
          .where(isNull(expenses.deletedAt))
          .groupBy(expenses.category)
          .orderBy(sql`sum(${expenses.amountCents}) desc`),
        db
          .select({
            date: expenses.occurredOn,
            expenseCount: sql<number>`count(*)::int`,
            amountCents: sql<string>`coalesce(sum(${expenses.amountCents}), 0)::bigint::text`,
          })
          .from(expenses)
          .where(and(isNull(expenses.deletedAt), gte(expenses.occurredOn, fourteenDaysAgoDate)))
          .groupBy(expenses.occurredOn)
          .orderBy(expenses.occurredOn),
        db
          .select({
            id: operationLogs.id,
            actorUserId: operationLogs.actorUserId,
            actorName: users.username,
            actorEmail: users.email,
            ledgerId: operationLogs.ledgerId,
            ledgerName: ledgers.name,
            action: operationLogs.action,
            targetType: operationLogs.targetType,
            targetId: operationLogs.targetId,
            requestId: operationLogs.requestId,
            details: operationLogs.details,
            createdAt: operationLogs.createdAt,
          })
          .from(operationLogs)
          .innerJoin(users, eq(operationLogs.actorUserId, users.id))
          .leftJoin(ledgers, eq(operationLogs.ledgerId, ledgers.id))
          .orderBy(desc(operationLogs.createdAt), desc(operationLogs.id))
          .limit(10),
      ]);

      const ledgerCounts = { ACTIVE: 0, SETTLING: 0, SETTLED: 0 };
      for (const row of ledgerStatusRows) {
        if (row.status in ledgerCounts) {
          ledgerCounts[row.status as keyof typeof ledgerCounts] = row.count;
        }
      }

      let pendingTransferCount = 0;
      let paidTransferCount = 0;
      let pendingAmountCents = '0';
      let paidAmountCents = '0';
      for (const row of transferStatusRows) {
        if (row.status === 'PENDING') {
          pendingTransferCount = row.count;
          pendingAmountCents = row.amountCents;
        } else if (row.status === 'PAID') {
          paidTransferCount = row.count;
          paidAmountCents = row.amountCents;
        }
      }

      let imageTotalCount = 0;
      let imageTotalBytes = 0;
      let coverCount = 0;
      let receiptCount = 0;
      let avatarCount = 0;
      for (const row of imageStatsRows) {
        imageTotalCount += row.count;
        imageTotalBytes += Number(row.bytes);
        if (row.kind === 'COVER') coverCount = row.count;
        else if (row.kind === 'RECEIPT') receiptCount = row.count;
        else if (row.kind === 'AVATAR') avatarCount = row.count;
      }

      return {
        users: {
          total: userStats?.total ?? 0,
          activeSessions: sessionStats?.activeSessions ?? 0,
          newLast7Days: userStats?.newLast7Days ?? 0,
        },
        ledgers: {
          total: ledgerCounts.ACTIVE + ledgerCounts.SETTLING + ledgerCounts.SETTLED,
          active: ledgerCounts.ACTIVE,
          settling: ledgerCounts.SETTLING,
          settled: ledgerCounts.SETTLED,
        },
        expenses: {
          totalCount: expenseStats?.totalCount ?? 0,
          totalAmountCents: expenseStats?.totalAmountCents ?? '0',
        },
        settlements: {
          batchCount: batchStats?.batchCount ?? 0,
          pendingTransferCount,
          paidTransferCount,
          pendingAmountCents,
          paidAmountCents,
        },
        images: {
          totalCount: imageTotalCount,
          totalBytes: imageTotalBytes,
          unboundCount: unboundStats?.unboundCount ?? 0,
          unboundCleanableCount: unboundStats?.unboundCleanableCount ?? 0,
          coverCount,
          receiptCount,
          avatarCount,
        },
        notifications: {
          totalCount: notifStats?.totalCount ?? 0,
          unreadCount: notifStats?.unreadCount ?? 0,
        },
        categoryBreakdown: categoryRows.map((row) => ({
          category: asCategory(row.category),
          expenseCount: row.expenseCount,
          amountCents: row.amountCents,
        })),
        recentDailyExpenses: dailyRows.map((row) => ({
          date: row.date,
          expenseCount: row.expenseCount,
          amountCents: row.amountCents,
        })),
        recentAuditLogs: await mapAuditRows(recentAuditRows),
      };
    },

    async listUsers({ page, pageSize, q }) {
      const pattern = q ? `%${escapeLike(q)}%` : null;
      const where = pattern
        ? or(ilike(users.username, pattern), ilike(users.email, pattern))
        : undefined;

      const [[countRow], rows] = await Promise.all([
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(users)
          .where(where),
        db
          .select({
            id: users.id,
            username: users.username,
            email: users.email,
            notificationEnabled: users.notificationEnabled,
            avatarImageId: users.avatarImageId,
            createdAt: users.createdAt,
            updatedAt: users.updatedAt,
            ledgerCount: sql<number>`(select count(*)::int from ledger_members lm where lm.user_id = ${users.id})`,
            activeSessionCount: sql<number>`(select count(*)::int from auth_sessions s where s.user_id = ${users.id} and s.revoked_at is null and s.expires_at > now())`,
          })
          .from(users)
          .where(where)
          .orderBy(desc(users.createdAt), desc(users.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);

      return {
        data: rows.map((row) => ({
          id: row.id,
          username: row.username,
          email: row.email,
          notificationEnabled: row.notificationEnabled,
          avatarImageId: row.avatarImageId,
          isAdmin: isAdmin(row.id),
          ledgerCount: row.ledgerCount,
          activeSessionCount: row.activeSessionCount,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        })),
        pagination: makePagination(page, pageSize, countRow?.total ?? 0),
      };
    },

    async listUserSessions(userId) {
      const [user] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!user) throw new AppError('NOT_FOUND', '用户不存在', 404);

      const now = new Date();
      const rows = await db
        .select()
        .from(authSessions)
        .where(eq(authSessions.userId, userId))
        .orderBy(desc(authSessions.createdAt), desc(authSessions.id))
        .limit(50);

      return rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        status: row.revokedAt ? 'REVOKED' : row.expiresAt <= now ? 'EXPIRED' : 'ACTIVE',
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
      }));
    },

    async revokeSession(sessionId, actorUserId, requestId) {
      return withTransaction(db, async (tx) => {
        const [session] = await tx
          .select()
          .from(authSessions)
          .where(eq(authSessions.id, sessionId))
          .limit(1);
        if (!session) throw new AppError('NOT_FOUND', '会话不存在', 404);
        if (session.revokedAt) {
          return { sessionId: session.id, revoked: false };
        }
        await tx
          .update(authSessions)
          .set({ revokedAt: new Date() })
          .where(and(eq(authSessions.id, sessionId), isNull(authSessions.revokedAt)));
        await appendAudit(tx, {
          actorUserId,
          ledgerId: null,
          action: 'ADMIN_SESSION_REVOKE',
          targetType: 'AUTH_SESSION',
          targetId: session.id,
          requestId,
          details: { targetUserId: session.userId },
        });
        return { sessionId: session.id, revoked: true };
      });
    },

    async revokeAllUserSessions(userId, actorUserId, requestId) {
      return withTransaction(db, async (tx) => {
        const [user] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);
        if (!user) throw new AppError('NOT_FOUND', '用户不存在', 404);

        const now = new Date();
        const revoked = await tx
          .update(authSessions)
          .set({ revokedAt: now })
          .where(
            and(
              eq(authSessions.userId, userId),
              isNull(authSessions.revokedAt),
              gte(authSessions.expiresAt, now),
            ),
          )
          .returning({ id: authSessions.id });

        if (revoked.length > 0) {
          await appendAudit(tx, {
            actorUserId,
            ledgerId: null,
            action: 'ADMIN_USER_SESSIONS_REVOKE_ALL',
            targetType: 'USER',
            targetId: userId,
            requestId,
            details: { revokedCount: revoked.length },
          });
        }
        return { userId, revokedCount: revoked.length };
      });
    },

    async listLedgers({ page, pageSize, q, status }) {
      const conditions = [];
      if (status !== 'ALL') {
        conditions.push(eq(ledgers.status, status));
      }
      if (q) {
        const pattern = `%${escapeLike(q)}%`;
        conditions.push(
          or(
            ilike(ledgers.name, pattern),
            ilike(users.username, pattern),
            ilike(users.email, pattern),
          ),
        );
      }
      const where = conditions.length > 0 ? and(...conditions) : undefined;

      const [[countRow], rows] = await Promise.all([
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(ledgers)
          .innerJoin(users, eq(ledgers.createdByUserId, users.id))
          .where(where),
        db
          .select({
            id: ledgers.id,
            name: ledgers.name,
            status: ledgers.status,
            coverKey: ledgers.coverKey,
            coverImageId: ledgers.coverImageId,
            version: ledgers.version,
            creatorId: ledgers.createdByUserId,
            creatorName: users.username,
            creatorEmail: users.email,
            settledAt: ledgers.settledAt,
            createdAt: ledgers.createdAt,
            updatedAt: ledgers.updatedAt,
            memberCount: sql<number>`(select count(*)::int from ledger_members lm where lm.ledger_id = ${ledgers.id})`,
            expenseCount: sql<number>`(select count(*)::int from expenses e where e.ledger_id = ${ledgers.id} and e.deleted_at is null)`,
            expenseTotalCents: sql<string>`(select coalesce(sum(e.amount_cents), 0)::bigint::text from expenses e where e.ledger_id = ${ledgers.id} and e.deleted_at is null)`,
          })
          .from(ledgers)
          .innerJoin(users, eq(ledgers.createdByUserId, users.id))
          .where(where)
          .orderBy(desc(ledgers.updatedAt), desc(ledgers.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);

      return {
        data: rows.map((row) => ({
          id: row.id,
          name: row.name,
          status: asLedgerStatus(row.status),
          coverKey: asCoverKey(row.coverKey),
          coverImageId: row.coverImageId,
          version: row.version,
          creatorId: row.creatorId,
          creatorName: row.creatorName,
          creatorEmail: row.creatorEmail,
          memberCount: row.memberCount,
          expenseCount: row.expenseCount,
          expenseTotalCents: row.expenseTotalCents,
          settledAt: row.settledAt ? row.settledAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        })),
        pagination: makePagination(page, pageSize, countRow?.total ?? 0),
      };
    },

    async getLedgerDetail(ledgerId) {
      const [ledgerRow] = await db
        .select({
          id: ledgers.id,
          name: ledgers.name,
          status: ledgers.status,
          coverKey: ledgers.coverKey,
          coverImageId: ledgers.coverImageId,
          version: ledgers.version,
          creatorId: ledgers.createdByUserId,
          creatorName: users.username,
          creatorEmail: users.email,
          settledAt: ledgers.settledAt,
          createdAt: ledgers.createdAt,
          updatedAt: ledgers.updatedAt,
        })
        .from(ledgers)
        .innerJoin(users, eq(ledgers.createdByUserId, users.id))
        .where(eq(ledgers.id, ledgerId))
        .limit(1);

      if (!ledgerRow) throw new AppError('NOT_FOUND', '账本不存在', 404);

      const [
        memberRows,
        paidRows,
        sharedRows,
        [inviteRow],
        [batchRow],
        recentExpenseRows,
        [expenseAgg],
      ] = await Promise.all([
        db
          .select({
            memberId: ledgerMembers.id,
            userId: ledgerMembers.userId,
            username: users.username,
            email: users.email,
            archivedAt: ledgerMembers.archivedAt,
            joinedAt: ledgerMembers.joinedAt,
          })
          .from(ledgerMembers)
          .innerJoin(users, eq(ledgerMembers.userId, users.id))
          .where(eq(ledgerMembers.ledgerId, ledgerId))
          .orderBy(ledgerMembers.joinedAt, ledgerMembers.id),
        db
          .select({
            memberId: expenses.payerMemberId,
            amountCents: sql<string>`coalesce(sum(${expenses.amountCents}), 0)::bigint::text`,
          })
          .from(expenses)
          .where(and(eq(expenses.ledgerId, ledgerId), isNull(expenses.deletedAt)))
          .groupBy(expenses.payerMemberId),
        db
          .select({
            memberId: expenseSplits.memberId,
            amountCents: sql<string>`coalesce(sum(${expenseSplits.amountCents}), 0)::bigint::text`,
          })
          .from(expenseSplits)
          .innerJoin(expenses, eq(expenseSplits.expenseId, expenses.id))
          .where(and(eq(expenseSplits.ledgerId, ledgerId), isNull(expenses.deletedAt)))
          .groupBy(expenseSplits.memberId),
        db
          .select()
          .from(invitations)
          .where(and(eq(invitations.ledgerId, ledgerId), isNull(invitations.revokedAt)))
          .limit(1),
        db
          .select()
          .from(settlementBatches)
          .where(eq(settlementBatches.ledgerId, ledgerId))
          .limit(1),
        db
          .select({
            id: expenses.id,
            title: expenses.title,
            amountCents: expenses.amountCents,
            category: expenses.category,
            occurredOn: expenses.occurredOn,
            splitMode: expenses.splitMode,
            payerMemberId: expenses.payerMemberId,
            recorderMemberId: expenses.recorderMemberId,
            note: expenses.note,
            createdAt: expenses.createdAt,
            receiptImageId: expenseImages.imageId,
          })
          .from(expenses)
          .leftJoin(expenseImages, eq(expenseImages.expenseId, expenses.id))
          .where(and(eq(expenses.ledgerId, ledgerId), isNull(expenses.deletedAt)))
          .orderBy(desc(expenses.occurredOn), desc(expenses.createdAt), desc(expenses.id))
          .limit(20),
        db
          .select({
            expenseCount: sql<number>`count(*)::int`,
            expenseTotalCents: sql<string>`coalesce(sum(${expenses.amountCents}), 0)::bigint::text`,
          })
          .from(expenses)
          .where(and(eq(expenses.ledgerId, ledgerId), isNull(expenses.deletedAt))),
      ]);

      const memberNameById = new Map(memberRows.map((m) => [m.memberId, m.username]));
      const paidByMember = new Map(paidRows.map((r) => [r.memberId, BigInt(r.amountCents)]));
      const sharedByMember = new Map(sharedRows.map((r) => [r.memberId, BigInt(r.amountCents)]));

      let settlement: AdminLedgerDetail['settlement'] = null;
      if (batchRow) {
        const transferRows = await db
          .select()
          .from(settlementTransfers)
          .where(eq(settlementTransfers.batchId, batchRow.id))
          .orderBy(settlementTransfers.sequence);

        let paidCount = 0;
        let pendingCount = 0;
        const transfers: AdminSettlementTransferItem[] = transferRows.map((t) => {
          if (t.status === 'PAID') paidCount += 1;
          else pendingCount += 1;
          return {
            id: t.id,
            sequence: t.sequence,
            payerMemberId: t.payerMemberId,
            payerName: memberNameById.get(t.payerMemberId) ?? '未知成员',
            payeeMemberId: t.payeeMemberId,
            payeeName: memberNameById.get(t.payeeMemberId) ?? '未知成员',
            amountCents: t.amountCents.toString(),
            status: t.status as 'PENDING' | 'PAID',
            registeredByName: t.registeredByMemberId
              ? (memberNameById.get(t.registeredByMemberId) ?? null)
              : null,
            registeredAt: t.registeredAt ? t.registeredAt.toISOString() : null,
            registrationNote: t.registrationNote,
          };
        });

        settlement = {
          batchId: batchRow.id,
          sourceVersion: batchRow.sourceVersion,
          expenseTotalCents: batchRow.expenseTotalCents.toString(),
          transferTotalCents: batchRow.transferTotalCents.toString(),
          transferCount: batchRow.transferCount,
          paidCount,
          pendingCount,
          algorithmVersion: batchRow.algorithmVersion,
          createdAt: batchRow.createdAt.toISOString(),
          transfers,
        };
      }

      const now = new Date();
      return {
        ledger: {
          id: ledgerRow.id,
          name: ledgerRow.name,
          status: asLedgerStatus(ledgerRow.status),
          coverKey: asCoverKey(ledgerRow.coverKey),
          coverImageId: ledgerRow.coverImageId,
          version: ledgerRow.version,
          creatorId: ledgerRow.creatorId,
          creatorName: ledgerRow.creatorName,
          creatorEmail: ledgerRow.creatorEmail,
          memberCount: memberRows.length,
          expenseCount: expenseAgg?.expenseCount ?? 0,
          expenseTotalCents: expenseAgg?.expenseTotalCents ?? '0',
          settledAt: ledgerRow.settledAt ? ledgerRow.settledAt.toISOString() : null,
          createdAt: ledgerRow.createdAt.toISOString(),
          updatedAt: ledgerRow.updatedAt.toISOString(),
        },
        invitation: inviteRow
          ? {
              id: inviteRow.id,
              code: inviteRow.code,
              expiresAt: inviteRow.expiresAt.toISOString(),
              expired: inviteRow.expiresAt <= now,
            }
          : null,
        members: memberRows.map((m) => {
          const paid = paidByMember.get(m.memberId) ?? 0n;
          const shared = sharedByMember.get(m.memberId) ?? 0n;
          const net = paid - shared;
          return {
            memberId: m.memberId,
            userId: m.userId,
            username: m.username,
            email: m.email,
            isCreator: m.userId === ledgerRow.creatorId,
            archivedAt: m.archivedAt ? m.archivedAt.toISOString() : null,
            joinedAt: m.joinedAt.toISOString(),
            paidCents: paid.toString(),
            sharedCents: shared.toString(),
            netCents: net.toString(),
          };
        }),
        settlement,
        recentExpenses: recentExpenseRows.map((row) => ({
          id: row.id,
          title: row.title,
          amountCents: row.amountCents.toString(),
          category: asCategory(row.category),
          occurredOn: row.occurredOn,
          splitMode: asSplitMode(row.splitMode),
          payerName: memberNameById.get(row.payerMemberId) ?? '未知成员',
          recorderName: memberNameById.get(row.recorderMemberId) ?? '未知成员',
          receiptImageId: row.receiptImageId,
          note: row.note,
          createdAt: row.createdAt.toISOString(),
        })),
      };
    },

    async listExpenses({ page, pageSize, q, ledgerId, category, splitMode, includeDeleted }) {
      const conditions = [];
      if (includeDeleted === 'false') {
        conditions.push(isNull(expenses.deletedAt));
      }
      if (ledgerId) {
        conditions.push(eq(expenses.ledgerId, ledgerId));
      }
      if (category !== 'ALL') {
        conditions.push(eq(expenses.category, category));
      }
      if (splitMode !== 'ALL') {
        conditions.push(eq(expenses.splitMode, splitMode));
      }
      if (q) {
        const pattern = `%${escapeLike(q)}%`;
        conditions.push(
          or(
            ilike(expenses.title, pattern),
            ilike(expenses.note, pattern),
            ilike(ledgers.name, pattern),
          ),
        );
      }
      const where = conditions.length > 0 ? and(...conditions) : undefined;

      const [[countRow], rows] = await Promise.all([
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(expenses)
          .innerJoin(ledgers, eq(expenses.ledgerId, ledgers.id))
          .where(where),
        db
          .select({
            id: expenses.id,
            ledgerId: expenses.ledgerId,
            ledgerName: ledgers.name,
            title: expenses.title,
            amountCents: expenses.amountCents,
            category: expenses.category,
            occurredOn: expenses.occurredOn,
            splitMode: expenses.splitMode,
            payerMemberId: expenses.payerMemberId,
            recorderMemberId: expenses.recorderMemberId,
            receiptImageId: expenseImages.imageId,
            note: expenses.note,
            deletedAt: expenses.deletedAt,
            createdAt: expenses.createdAt,
          })
          .from(expenses)
          .innerJoin(ledgers, eq(expenses.ledgerId, ledgers.id))
          .leftJoin(expenseImages, eq(expenseImages.expenseId, expenses.id))
          .where(where)
          .orderBy(desc(expenses.occurredOn), desc(expenses.createdAt), desc(expenses.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);

      const memberIds = Array.from(
        new Set(rows.flatMap((row) => [row.payerMemberId, row.recorderMemberId])),
      );
      const memberNames = new Map<string, string>();
      if (memberIds.length > 0) {
        const memberRows = await db
          .select({
            memberId: ledgerMembers.id,
            username: users.username,
          })
          .from(ledgerMembers)
          .innerJoin(users, eq(ledgerMembers.userId, users.id))
          .where(inArray(ledgerMembers.id, memberIds));
        for (const m of memberRows) {
          memberNames.set(m.memberId, m.username);
        }
      }

      return {
        data: rows.map((row) => ({
          id: row.id,
          ledgerId: row.ledgerId,
          ledgerName: row.ledgerName,
          title: row.title,
          amountCents: row.amountCents.toString(),
          category: asCategory(row.category),
          occurredOn: row.occurredOn,
          splitMode: asSplitMode(row.splitMode),
          payerName: memberNames.get(row.payerMemberId) ?? '未知成员',
          recorderName: memberNames.get(row.recorderMemberId) ?? '未知成员',
          receiptImageId: row.receiptImageId,
          note: row.note,
          deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
        })),
        pagination: makePagination(page, pageSize, countRow?.total ?? 0),
      };
    },

    async listSettlements({ page, pageSize, q, status }) {
      const conditions = [];
      if (status !== 'ALL') {
        conditions.push(eq(ledgers.status, status));
      }
      if (q) {
        const pattern = `%${escapeLike(q)}%`;
        conditions.push(ilike(ledgers.name, pattern));
      }
      const where = conditions.length > 0 ? and(...conditions) : undefined;

      const [[countRow], batchRows] = await Promise.all([
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(settlementBatches)
          .innerJoin(ledgers, eq(settlementBatches.ledgerId, ledgers.id))
          .where(where),
        db
          .select({
            id: settlementBatches.id,
            ledgerId: settlementBatches.ledgerId,
            ledgerName: ledgers.name,
            ledgerStatus: ledgers.status,
            createdByMemberId: settlementBatches.createdByMemberId,
            sourceVersion: settlementBatches.sourceVersion,
            expenseTotalCents: settlementBatches.expenseTotalCents,
            transferTotalCents: settlementBatches.transferTotalCents,
            transferCount: settlementBatches.transferCount,
            algorithmVersion: settlementBatches.algorithmVersion,
            createdAt: settlementBatches.createdAt,
            settledAt: ledgers.settledAt,
          })
          .from(settlementBatches)
          .innerJoin(ledgers, eq(settlementBatches.ledgerId, ledgers.id))
          .where(where)
          .orderBy(desc(settlementBatches.createdAt), desc(settlementBatches.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);

      const batchIds = batchRows.map((b) => b.id);
      const transferRows =
        batchIds.length > 0
          ? await db
              .select()
              .from(settlementTransfers)
              .where(inArray(settlementTransfers.batchId, batchIds))
              .orderBy(settlementTransfers.sequence)
          : [];

      const memberIds = Array.from(
        new Set([
          ...batchRows.map((b) => b.createdByMemberId),
          ...transferRows.flatMap((t) =>
            [t.payerMemberId, t.payeeMemberId, t.registeredByMemberId].filter(
              (id): id is string => id !== null,
            ),
          ),
        ]),
      );

      const memberNames = new Map<string, string>();
      if (memberIds.length > 0) {
        const memberRows = await db
          .select({ memberId: ledgerMembers.id, username: users.username })
          .from(ledgerMembers)
          .innerJoin(users, eq(ledgerMembers.userId, users.id))
          .where(inArray(ledgerMembers.id, memberIds));
        for (const m of memberRows) {
          memberNames.set(m.memberId, m.username);
        }
      }

      const transfersByBatch = new Map<string, AdminSettlementTransferItem[]>();
      for (const t of transferRows) {
        const list = transfersByBatch.get(t.batchId) ?? [];
        list.push({
          id: t.id,
          sequence: t.sequence,
          payerMemberId: t.payerMemberId,
          payerName: memberNames.get(t.payerMemberId) ?? '未知成员',
          payeeMemberId: t.payeeMemberId,
          payeeName: memberNames.get(t.payeeMemberId) ?? '未知成员',
          amountCents: t.amountCents.toString(),
          status: t.status as 'PENDING' | 'PAID',
          registeredByName: t.registeredByMemberId
            ? (memberNames.get(t.registeredByMemberId) ?? null)
            : null,
          registeredAt: t.registeredAt ? t.registeredAt.toISOString() : null,
          registrationNote: t.registrationNote,
        });
        transfersByBatch.set(t.batchId, list);
      }

      return {
        data: batchRows.map((b) => {
          const transfers = transfersByBatch.get(b.id) ?? [];
          const paidCount = transfers.filter((t) => t.status === 'PAID').length;
          const pendingCount = transfers.length - paidCount;
          return {
            id: b.id,
            ledgerId: b.ledgerId,
            ledgerName: b.ledgerName,
            ledgerStatus: asLedgerStatus(b.ledgerStatus),
            sourceVersion: b.sourceVersion,
            expenseTotalCents: b.expenseTotalCents.toString(),
            transferTotalCents: b.transferTotalCents.toString(),
            transferCount: b.transferCount,
            paidCount,
            pendingCount,
            algorithmVersion: b.algorithmVersion,
            createdByName: memberNames.get(b.createdByMemberId) ?? '未知成员',
            createdAt: b.createdAt.toISOString(),
            settledAt: b.settledAt ? b.settledAt.toISOString() : null,
            transfers,
          };
        }),
        pagination: makePagination(page, pageSize, countRow?.total ?? 0),
      };
    },

    async listAuditLogs({ page, pageSize, q, action, ledgerId }) {
      const conditions = [];
      if (action) {
        conditions.push(eq(operationLogs.action, action));
      }
      if (ledgerId) {
        conditions.push(eq(operationLogs.ledgerId, ledgerId));
      }
      if (q) {
        const pattern = `%${escapeLike(q)}%`;
        conditions.push(
          or(
            ilike(operationLogs.action, pattern),
            ilike(operationLogs.targetType, pattern),
            ilike(users.username, pattern),
            ilike(users.email, pattern),
            sql`${operationLogs.requestId}::text ilike ${pattern}`,
          ),
        );
      }
      const where = conditions.length > 0 ? and(...conditions) : undefined;

      const [[countRow], rows] = await Promise.all([
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(operationLogs)
          .innerJoin(users, eq(operationLogs.actorUserId, users.id))
          .where(where),
        db
          .select({
            id: operationLogs.id,
            actorUserId: operationLogs.actorUserId,
            actorName: users.username,
            actorEmail: users.email,
            ledgerId: operationLogs.ledgerId,
            ledgerName: ledgers.name,
            action: operationLogs.action,
            targetType: operationLogs.targetType,
            targetId: operationLogs.targetId,
            requestId: operationLogs.requestId,
            details: operationLogs.details,
            createdAt: operationLogs.createdAt,
          })
          .from(operationLogs)
          .innerJoin(users, eq(operationLogs.actorUserId, users.id))
          .leftJoin(ledgers, eq(operationLogs.ledgerId, ledgers.id))
          .where(where)
          .orderBy(desc(operationLogs.createdAt), desc(operationLogs.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);

      return {
        data: await mapAuditRows(rows),
        pagination: makePagination(page, pageSize, countRow?.total ?? 0),
      };
    },

    async listImages({ page, pageSize, kind, bound }) {
      const boundExpr = sql<boolean>`(
        ${imageAssets.ledgerId} is not null
        or exists (select 1 from ledgers l where l.cover_image_id = ${imageAssets.id})
        or exists (select 1 from users u where u.avatar_image_id = ${imageAssets.id})
        or exists (select 1 from expense_images ei where ei.image_id = ${imageAssets.id})
      )`;

      const conditions = [];
      if (kind !== 'ALL') {
        conditions.push(eq(imageAssets.kind, kind));
      }
      if (bound === 'BOUND') {
        conditions.push(sql`${boundExpr} = true`);
      } else if (bound === 'UNBOUND') {
        conditions.push(sql`${boundExpr} = false`);
      }
      const where = conditions.length > 0 ? and(...conditions) : undefined;
      const cleanableCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

      const [[countRow], rows] = await Promise.all([
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(imageAssets)
          .where(where),
        db
          .select({
            id: imageAssets.id,
            kind: imageAssets.kind,
            mimeType: imageAssets.mimeType,
            byteSize: imageAssets.byteSize,
            width: imageAssets.width,
            height: imageAssets.height,
            ledgerId: imageAssets.ledgerId,
            ledgerName: ledgers.name,
            uploadedByUserId: imageAssets.uploadedByUserId,
            uploaderName: users.username,
            isBound: boundExpr,
            createdAt: imageAssets.createdAt,
          })
          .from(imageAssets)
          .innerJoin(users, eq(imageAssets.uploadedByUserId, users.id))
          .leftJoin(ledgers, eq(imageAssets.ledgerId, ledgers.id))
          .where(where)
          .orderBy(desc(imageAssets.createdAt), desc(imageAssets.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);

      return {
        data: rows.map((row) => ({
          id: row.id,
          kind: asImageKind(row.kind),
          mimeType: asImageMime(row.mimeType),
          byteSize: row.byteSize,
          width: row.width,
          height: row.height,
          ledgerId: row.ledgerId,
          ledgerName: row.ledgerName,
          uploadedByUserId: row.uploadedByUserId,
          uploaderName: row.uploaderName,
          isBound: row.isBound,
          isCleanable: !row.isBound && row.createdAt < cleanableCutoff,
          createdAt: row.createdAt.toISOString(),
        })),
        pagination: makePagination(page, pageSize, countRow?.total ?? 0),
      };
    },

    async getImageBinary(imageId, actorUserId, requestId) {
      return withTransaction(db, async (tx) => {
        const [row] = await tx
          .select({
            content: imageAssets.content,
            mimeType: imageAssets.mimeType,
            kind: imageAssets.kind,
            ledgerId: imageAssets.ledgerId,
            uploadedByUserId: imageAssets.uploadedByUserId,
          })
          .from(imageAssets)
          .where(eq(imageAssets.id, imageId))
          .limit(1);
        if (!row) throw new AppError('NOT_FOUND', '图片不存在', 404);
        await appendAudit(tx, {
          actorUserId,
          ledgerId: null,
          action: 'ADMIN_IMAGE_VIEW',
          targetType: 'IMAGE_ASSET',
          targetId: imageId,
          requestId,
          details: { kind: row.kind, ledgerId: row.ledgerId, ownerUserId: row.uploadedByUserId },
        });
        return { content: new Uint8Array(row.content), mimeType: row.mimeType };
      });
    },

    async cleanupImages(actorUserId, requestId) {
      const deletedCount = await cleanupTemporaryImages(db);
      await withTransaction(db, async (tx) => {
        await appendAudit(tx, {
          actorUserId,
          ledgerId: null,
          action: 'ADMIN_IMAGE_CLEANUP',
          targetType: 'IMAGE_ASSET',
          targetId: null,
          requestId,
          details: { deletedCount },
        });
      });
      return { deletedCount };
    },
  };
}
