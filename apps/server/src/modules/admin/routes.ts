import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  adminAuditLogsQuerySchema,
  adminAuditLogsResponseSchema,
  adminExpensesQuerySchema,
  adminExpensesResponseSchema,
  adminImageCleanupResponseSchema,
  adminImagesQuerySchema,
  adminImagesResponseSchema,
  adminLedgerDetailResponseSchema,
  adminLedgersQuerySchema,
  adminLedgersResponseSchema,
  adminMeResponseSchema,
  adminOverviewResponseSchema,
  adminRevokeAllSessionsResponseSchema,
  adminRevokeSessionResponseSchema,
  adminSettlementsQuerySchema,
  adminSettlementsResponseSchema,
  adminUserSessionsResponseSchema,
  adminUsersQuerySchema,
  adminUsersResponseSchema,
  errorResponseSchema,
  uuidSchema,
} from '@tongzhang/contracts';
import type { AdminService } from './service.js';

const standardErrorResponses = {
  400: errorResponseSchema,
  401: errorResponseSchema,
  403: errorResponseSchema,
  404: errorResponseSchema,
  409: errorResponseSchema,
  429: errorResponseSchema,
};

export function registerAdminRoutes(app: FastifyInstance, service: AdminService) {
  if (!app.hasDecorator('authenticate')) {
    throw new Error('admin 路由需要认证，注册前必须提供 app.authenticate');
  }

  async function requireAdmin(request: FastifyRequest) {
    const principal = await app.authenticate(request);
    request.principal = principal;
    await service.assertAdmin(principal.userId);
  }

  const commonRouteOptions = {
    config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
    onRequest: requireAdmin,
    onSend: async (_request: FastifyRequest, reply: { header: (k: string, v: string) => void }) => {
      reply.header('Cache-Control', 'no-store');
    },
  };

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/me',
    schema: {
      tags: ['admin'],
      operationId: 'M01',
      security: [{ bearerAuth: [] }],
      response: { 200: adminMeResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const data = await service.assertAdmin(request.principal!.userId);
      return { data };
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/overview',
    schema: {
      tags: ['admin'],
      operationId: 'M02',
      security: [{ bearerAuth: [] }],
      response: { 200: adminOverviewResponseSchema, ...standardErrorResponses },
    },
    handler: async () => {
      const data = await service.getOverview();
      return { data };
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/users',
    schema: {
      tags: ['admin'],
      operationId: 'M03',
      security: [{ bearerAuth: [] }],
      querystring: adminUsersQuerySchema,
      response: { 200: adminUsersResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const query = request.query as z.output<typeof adminUsersQuerySchema>;
      return service.listUsers(query);
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/users/:userId/sessions',
    schema: {
      tags: ['admin'],
      operationId: 'M04',
      security: [{ bearerAuth: [] }],
      params: z.object({ userId: uuidSchema }),
      response: { 200: adminUserSessionsResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const { userId } = request.params as { userId: string };
      return { data: await service.listUserSessions(userId) };
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'POST',
    url: '/api/v1/admin/sessions/:sessionId/revoke',
    schema: {
      tags: ['admin'],
      operationId: 'M05',
      security: [{ bearerAuth: [] }],
      params: z.object({ sessionId: uuidSchema }),
      response: { 200: adminRevokeSessionResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const { sessionId } = request.params as { sessionId: string };
      const data = await service.revokeSession(sessionId, request.principal!.userId, request.id);
      return { data };
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'POST',
    url: '/api/v1/admin/users/:userId/sessions/revoke-all',
    schema: {
      tags: ['admin'],
      operationId: 'M06',
      security: [{ bearerAuth: [] }],
      params: z.object({ userId: uuidSchema }),
      response: { 200: adminRevokeAllSessionsResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const { userId } = request.params as { userId: string };
      const data = await service.revokeAllUserSessions(
        userId,
        request.principal!.userId,
        request.id,
      );
      return { data };
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/ledgers',
    schema: {
      tags: ['admin'],
      operationId: 'M07',
      security: [{ bearerAuth: [] }],
      querystring: adminLedgersQuerySchema,
      response: { 200: adminLedgersResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const query = request.query as z.output<typeof adminLedgersQuerySchema>;
      return service.listLedgers(query);
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/ledgers/:ledgerId',
    schema: {
      tags: ['admin'],
      operationId: 'M08',
      security: [{ bearerAuth: [] }],
      params: z.object({ ledgerId: uuidSchema }),
      response: { 200: adminLedgerDetailResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const { ledgerId } = request.params as { ledgerId: string };
      return { data: await service.getLedgerDetail(ledgerId) };
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/expenses',
    schema: {
      tags: ['admin'],
      operationId: 'M09',
      security: [{ bearerAuth: [] }],
      querystring: adminExpensesQuerySchema,
      response: { 200: adminExpensesResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const query = request.query as z.output<typeof adminExpensesQuerySchema>;
      return service.listExpenses(query);
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/settlements',
    schema: {
      tags: ['admin'],
      operationId: 'M10',
      security: [{ bearerAuth: [] }],
      querystring: adminSettlementsQuerySchema,
      response: { 200: adminSettlementsResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const query = request.query as z.output<typeof adminSettlementsQuerySchema>;
      return service.listSettlements(query);
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/audit-logs',
    schema: {
      tags: ['admin'],
      operationId: 'M11',
      security: [{ bearerAuth: [] }],
      querystring: adminAuditLogsQuerySchema,
      response: { 200: adminAuditLogsResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const query = request.query as z.output<typeof adminAuditLogsQuerySchema>;
      return service.listAuditLogs(query);
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/images',
    schema: {
      tags: ['admin'],
      operationId: 'M12',
      security: [{ bearerAuth: [] }],
      querystring: adminImagesQuerySchema,
      response: { 200: adminImagesResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const query = request.query as z.output<typeof adminImagesQuerySchema>;
      return service.listImages(query);
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'GET',
    url: '/api/v1/admin/images/:imageId',
    schema: {
      tags: ['admin'],
      operationId: 'M13',
      security: [{ bearerAuth: [] }],
      params: z.object({ imageId: uuidSchema }),
      response: standardErrorResponses,
    },
    handler: async (request, reply) => {
      const { imageId } = request.params as { imageId: string };
      const image = await service.getImageBinary(imageId, request.principal!.userId, request.id);
      return reply.type(image.mimeType).send(Buffer.from(image.content));
    },
  });

  app.route({
    ...commonRouteOptions,
    method: 'POST',
    url: '/api/v1/admin/images/cleanup',
    schema: {
      tags: ['admin'],
      operationId: 'M14',
      security: [{ bearerAuth: [] }],
      response: { 200: adminImageCleanupResponseSchema, ...standardErrorResponses },
    },
    handler: async (request) => {
      const data = await service.cleanupImages(request.principal!.userId, request.id);
      return { data };
    },
  });
}
