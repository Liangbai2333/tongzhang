import { z } from 'zod';
import { userSelfSchema } from './auth.js';
import { envelope } from './http.js';
import {
  categorySchema,
  coverKeySchema,
  instantSchema,
  ledgerStatusSchema,
  localDateSchema,
  moneySchema,
  nonnegativeMoneySchema,
  uuidSchema,
  versionSchema,
} from './scalars.js';

export const adminSplitModeSchema = z.enum(['EQUAL', 'SHARES', 'AMOUNT']);
export const adminImageKindSchema = z.enum(['COVER', 'RECEIPT', 'AVATAR']);
export const adminSessionStatusSchema = z.enum(['ACTIVE', 'EXPIRED', 'REVOKED']);
export const adminTransferStatusSchema = z.enum(['PENDING', 'PAID']);

export const adminPaginationSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(50),
  total: z.number().int().min(0),
});

export const adminPaginated = <T extends z.ZodType>(item: T) =>
  z.object({
    data: z.array(item),
    pagination: adminPaginationSchema,
  });

export const adminPageQueryShape = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
};

const optionalSearchQuery = z
  .string()
  .trim()
  .max(100)
  .transform((value) => (value === '' ? undefined : value))
  .optional();

export const adminMeSchema = z.object({
  user: userSelfSchema,
  isAdmin: z.literal(true),
});

export const adminAuditLogItemSchema = z.object({
  id: uuidSchema,
  actorUserId: uuidSchema,
  actorName: z.string(),
  actorEmail: z.string(),
  ledgerId: uuidSchema.nullable(),
  ledgerName: z.string().nullable(),
  action: z.string(),
  targetType: z.string(),
  targetId: uuidSchema.nullable(),
  requestId: uuidSchema,
  details: z.record(z.string(), z.unknown()),
  createdAt: instantSchema,
});

export const adminOverviewSchema = z.object({
  users: z.object({
    total: z.number().int().min(0),
    activeSessions: z.number().int().min(0),
    newLast7Days: z.number().int().min(0),
  }),
  ledgers: z.object({
    total: z.number().int().min(0),
    active: z.number().int().min(0),
    settling: z.number().int().min(0),
    settled: z.number().int().min(0),
  }),
  expenses: z.object({
    totalCount: z.number().int().min(0),
    totalAmountCents: nonnegativeMoneySchema,
  }),
  settlements: z.object({
    batchCount: z.number().int().min(0),
    pendingTransferCount: z.number().int().min(0),
    paidTransferCount: z.number().int().min(0),
    pendingAmountCents: nonnegativeMoneySchema,
    paidAmountCents: nonnegativeMoneySchema,
  }),
  images: z.object({
    totalCount: z.number().int().min(0),
    totalBytes: z.number().int().min(0),
    unboundCount: z.number().int().min(0),
    unboundCleanableCount: z.number().int().min(0),
    coverCount: z.number().int().min(0),
    receiptCount: z.number().int().min(0),
    avatarCount: z.number().int().min(0),
  }),
  notifications: z.object({
    totalCount: z.number().int().min(0),
    unreadCount: z.number().int().min(0),
  }),
  categoryBreakdown: z.array(
    z.object({
      category: categorySchema,
      expenseCount: z.number().int().min(0),
      amountCents: nonnegativeMoneySchema,
    }),
  ),
  recentDailyExpenses: z.array(
    z.object({
      date: localDateSchema,
      expenseCount: z.number().int().min(0),
      amountCents: nonnegativeMoneySchema,
    }),
  ),
  recentAuditLogs: z.array(adminAuditLogItemSchema),
});

export const adminUsersQuerySchema = z.object({
  ...adminPageQueryShape,
  q: optionalSearchQuery,
});

export const adminUserItemSchema = z.object({
  id: uuidSchema,
  username: z.string(),
  email: z.string(),
  notificationEnabled: z.boolean(),
  avatarImageId: uuidSchema.nullable(),
  isAdmin: z.boolean(),
  ledgerCount: z.number().int().min(0),
  activeSessionCount: z.number().int().min(0),
  createdAt: instantSchema,
  updatedAt: instantSchema,
});

export const adminSessionItemSchema = z.object({
  id: uuidSchema,
  userId: uuidSchema,
  status: adminSessionStatusSchema,
  createdAt: instantSchema,
  expiresAt: instantSchema,
  revokedAt: instantSchema.nullable(),
});

export const adminRevokeSessionResultSchema = z.object({
  sessionId: uuidSchema,
  revoked: z.boolean(),
});

export const adminRevokeAllSessionsResultSchema = z.object({
  userId: uuidSchema,
  revokedCount: z.number().int().min(0),
});

export const adminLedgersQuerySchema = z.object({
  ...adminPageQueryShape,
  q: optionalSearchQuery,
  status: z.enum(['ALL', 'ACTIVE', 'SETTLING', 'SETTLED']).default('ALL'),
});

export const adminLedgerItemSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  status: ledgerStatusSchema,
  coverKey: coverKeySchema.nullable(),
  coverImageId: uuidSchema.nullable(),
  version: versionSchema,
  creatorId: uuidSchema,
  creatorName: z.string(),
  creatorEmail: z.string(),
  memberCount: z.number().int().min(0),
  expenseCount: z.number().int().min(0),
  expenseTotalCents: nonnegativeMoneySchema,
  settledAt: instantSchema.nullable(),
  createdAt: instantSchema,
  updatedAt: instantSchema,
});

export const adminLedgerMemberDetailSchema = z.object({
  memberId: uuidSchema,
  userId: uuidSchema,
  username: z.string(),
  email: z.string(),
  isCreator: z.boolean(),
  archivedAt: instantSchema.nullable(),
  joinedAt: instantSchema,
  paidCents: nonnegativeMoneySchema,
  sharedCents: nonnegativeMoneySchema,
  netCents: moneySchema,
});

export const adminSettlementTransferItemSchema = z.object({
  id: uuidSchema,
  sequence: z.number().int().min(1),
  payerMemberId: uuidSchema,
  payerName: z.string(),
  payeeMemberId: uuidSchema,
  payeeName: z.string(),
  amountCents: nonnegativeMoneySchema,
  status: adminTransferStatusSchema,
  registeredByName: z.string().nullable(),
  registeredAt: instantSchema.nullable(),
  registrationNote: z.string().nullable(),
});

export const adminLedgerDetailSchema = z.object({
  ledger: adminLedgerItemSchema,
  invitation: z
    .object({
      id: uuidSchema,
      code: z.string(),
      expiresAt: instantSchema,
      expired: z.boolean(),
    })
    .nullable(),
  members: z.array(adminLedgerMemberDetailSchema),
  settlement: z
    .object({
      batchId: uuidSchema,
      sourceVersion: versionSchema,
      expenseTotalCents: nonnegativeMoneySchema,
      transferTotalCents: nonnegativeMoneySchema,
      transferCount: z.number().int().min(0),
      paidCount: z.number().int().min(0),
      pendingCount: z.number().int().min(0),
      algorithmVersion: z.string(),
      createdAt: instantSchema,
      transfers: z.array(adminSettlementTransferItemSchema),
    })
    .nullable(),
  recentExpenses: z.array(
    z.object({
      id: uuidSchema,
      title: z.string(),
      amountCents: nonnegativeMoneySchema,
      category: categorySchema,
      occurredOn: localDateSchema,
      splitMode: adminSplitModeSchema,
      payerName: z.string(),
      recorderName: z.string(),
      receiptImageId: uuidSchema.nullable(),
      note: z.string().nullable(),
      createdAt: instantSchema,
    }),
  ),
});

export const adminExpensesQuerySchema = z.object({
  ...adminPageQueryShape,
  q: optionalSearchQuery,
  ledgerId: uuidSchema.optional(),
  category: z
    .enum(['ALL', 'DINING', 'TRANSPORT', 'TICKET', 'LODGING', 'SHOPPING', 'OTHER'])
    .default('ALL'),
  splitMode: z.enum(['ALL', 'EQUAL', 'SHARES', 'AMOUNT']).default('ALL'),
  includeDeleted: z.enum(['true', 'false']).default('false'),
});

export const adminExpenseItemSchema = z.object({
  id: uuidSchema,
  ledgerId: uuidSchema,
  ledgerName: z.string(),
  title: z.string(),
  amountCents: nonnegativeMoneySchema,
  category: categorySchema,
  occurredOn: localDateSchema,
  splitMode: adminSplitModeSchema,
  payerName: z.string(),
  recorderName: z.string(),
  receiptImageId: uuidSchema.nullable(),
  note: z.string().nullable(),
  deletedAt: instantSchema.nullable(),
  createdAt: instantSchema,
});

export const adminSettlementsQuerySchema = z.object({
  ...adminPageQueryShape,
  q: optionalSearchQuery,
  status: z.enum(['ALL', 'SETTLING', 'SETTLED']).default('ALL'),
});

export const adminSettlementBatchItemSchema = z.object({
  id: uuidSchema,
  ledgerId: uuidSchema,
  ledgerName: z.string(),
  ledgerStatus: ledgerStatusSchema,
  sourceVersion: versionSchema,
  expenseTotalCents: nonnegativeMoneySchema,
  transferTotalCents: nonnegativeMoneySchema,
  transferCount: z.number().int().min(0),
  paidCount: z.number().int().min(0),
  pendingCount: z.number().int().min(0),
  algorithmVersion: z.string(),
  createdByName: z.string(),
  createdAt: instantSchema,
  settledAt: instantSchema.nullable(),
  transfers: z.array(adminSettlementTransferItemSchema),
});

export const adminAuditLogsQuerySchema = z.object({
  ...adminPageQueryShape,
  q: optionalSearchQuery,
  action: optionalSearchQuery,
  ledgerId: uuidSchema.optional(),
});

export const adminImagesQuerySchema = z.object({
  ...adminPageQueryShape,
  kind: z.enum(['ALL', 'COVER', 'RECEIPT', 'AVATAR']).default('ALL'),
  bound: z.enum(['ALL', 'BOUND', 'UNBOUND']).default('ALL'),
});

export const adminImageItemSchema = z.object({
  id: uuidSchema,
  kind: adminImageKindSchema,
  mimeType: z.enum(['image/jpeg', 'image/png']),
  byteSize: z.number().int().min(1),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  ledgerId: uuidSchema.nullable(),
  ledgerName: z.string().nullable(),
  uploadedByUserId: uuidSchema,
  uploaderName: z.string(),
  isBound: z.boolean(),
  isCleanable: z.boolean(),
  createdAt: instantSchema,
});

export const adminImageCleanupResultSchema = z.object({
  deletedCount: z.number().int().min(0),
});

export const adminMeResponseSchema = envelope(adminMeSchema);
export const adminOverviewResponseSchema = envelope(adminOverviewSchema);
export const adminUsersResponseSchema = adminPaginated(adminUserItemSchema);
export const adminUserSessionsResponseSchema = envelope(z.array(adminSessionItemSchema));
export const adminRevokeSessionResponseSchema = envelope(adminRevokeSessionResultSchema);
export const adminRevokeAllSessionsResponseSchema = envelope(adminRevokeAllSessionsResultSchema);
export const adminLedgersResponseSchema = adminPaginated(adminLedgerItemSchema);
export const adminLedgerDetailResponseSchema = envelope(adminLedgerDetailSchema);
export const adminExpensesResponseSchema = adminPaginated(adminExpenseItemSchema);
export const adminSettlementsResponseSchema = adminPaginated(adminSettlementBatchItemSchema);
export const adminAuditLogsResponseSchema = adminPaginated(adminAuditLogItemSchema);
export const adminImagesResponseSchema = adminPaginated(adminImageItemSchema);
export const adminImageCleanupResponseSchema = envelope(adminImageCleanupResultSchema);

export type AdminMe = z.infer<typeof adminMeSchema>;
export type AdminOverview = z.infer<typeof adminOverviewSchema>;
export type AdminUserItem = z.infer<typeof adminUserItemSchema>;
export type AdminSessionItem = z.infer<typeof adminSessionItemSchema>;
export type AdminLedgerItem = z.infer<typeof adminLedgerItemSchema>;
export type AdminLedgerDetail = z.infer<typeof adminLedgerDetailSchema>;
export type AdminExpenseItem = z.infer<typeof adminExpenseItemSchema>;
export type AdminSettlementBatchItem = z.infer<typeof adminSettlementBatchItemSchema>;
export type AdminSettlementTransferItem = z.infer<typeof adminSettlementTransferItemSchema>;
export type AdminAuditLogItem = z.infer<typeof adminAuditLogItemSchema>;
export type AdminImageItem = z.infer<typeof adminImageItemSchema>;
export type AdminPagination = z.infer<typeof adminPaginationSchema>;
