import {
  adminAuditLogsResponseSchema,
  adminExpensesResponseSchema,
  adminImageCleanupResponseSchema,
  adminImagesResponseSchema,
  adminLedgerDetailResponseSchema,
  adminLedgersResponseSchema,
  adminMeResponseSchema,
  adminOverviewResponseSchema,
  adminRevokeAllSessionsResponseSchema,
  adminRevokeSessionResponseSchema,
  adminSettlementsResponseSchema,
  adminUserSessionsResponseSchema,
  adminUsersResponseSchema,
  authResultSchema,
  errorResponseSchema,
  tokenPairSchema,
  type AdminAuditLogItem,
  type AdminExpenseItem,
  type AdminImageItem,
  type AdminLedgerDetail,
  type AdminLedgerItem,
  type AdminMe,
  type AdminOverview,
  type AdminPagination,
  type AdminSessionItem,
  type AdminSettlementBatchItem,
  type AdminUserItem,
  type Category,
  type TokenPair,
} from '@tongzhang/contracts';

const REFRESH_TOKEN_STORAGE_KEY = 'tongzhang.admin.refreshToken';
const REFRESH_BUFFER_MS = 30_000;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

interface TokenState {
  accessToken: string;
  accessTokenExpiresAtMs: number;
  refreshToken: string;
}

let tokenState: TokenState | null = null;
let refreshPromise: Promise<TokenState> | null = null;
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export function getStoredRefreshToken(): string | null {
  try {
    return window.sessionStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setTokens(pair: TokenPair) {
  tokenState = {
    accessToken: pair.accessToken,
    accessTokenExpiresAtMs: Date.parse(pair.accessTokenExpiresAt),
    refreshToken: pair.refreshToken,
  };
  try {
    window.sessionStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, pair.refreshToken);
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function clearTokens() {
  tokenState = null;
  refreshPromise = null;
  try {
    window.sessionStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  try {
    const json = await response.json();
    const parsed = errorResponseSchema.safeParse(json);
    if (parsed.success) {
      return new ApiError(response.status, parsed.data.error.code, parsed.data.error.message);
    }
  } catch {
    // Non-JSON error body
  }
  return new ApiError(response.status, 'HTTP_ERROR', `请求失败 (${response.status})`);
}

export async function refreshSession(refreshToken?: string): Promise<TokenState> {
  if (refreshPromise) return refreshPromise;
  const token = refreshToken ?? tokenState?.refreshToken ?? getStoredRefreshToken();
  if (!token) {
    throw new ApiError(401, 'UNAUTHENTICATED', '未登录');
  }
  refreshPromise = (async () => {
    const response = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: token }),
    });
    if (!response.ok) {
      clearTokens();
      throw await parseErrorResponse(response);
    }
    const body = (await response.json()) as { data: unknown };
    const parsed = tokenPairSchema.parse(body.data);
    setTokens(parsed);
    return tokenState!;
  })();
  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

async function ensureAccessToken(): Promise<string> {
  if (!tokenState) {
    const stored = getStoredRefreshToken();
    if (!stored) throw new ApiError(401, 'UNAUTHENTICATED', '请先登录');
    const refreshed = await refreshSession(stored);
    return refreshed.accessToken;
  }
  if (Date.now() + REFRESH_BUFFER_MS >= tokenState.accessTokenExpiresAtMs) {
    const refreshed = await refreshSession(tokenState.refreshToken);
    return refreshed.accessToken;
  }
  return tokenState.accessToken;
}

async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = await ensureAccessToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(path, { ...init, headers });
  if (response.status === 401) {
    clearTokens();
    onUnauthorized?.();
    throw await parseErrorResponse(response);
  }
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return response;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export async function loginAdmin(account: string, password: string): Promise<AdminMe> {
  const loginResponse = await fetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account, password }),
  });
  if (!loginResponse.ok) {
    throw await parseErrorResponse(loginResponse);
  }
  const loginJson = (await loginResponse.json()) as { data: unknown };
  const auth = authResultSchema.parse(loginJson.data);
  setTokens(auth);
  try {
    return await fetchAdminMe();
  } catch (error) {
    // Non-admin account: revoke the just-created session cleanly so no dangling session stays open.
    try {
      await fetch('/api/v1/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.accessToken}` },
      });
    } catch {
      // Best-effort cleanup
    }
    clearTokens();
    throw error;
  }
}

export async function logoutAdmin(): Promise<void> {
  try {
    if (tokenState) {
      await fetch('/api/v1/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenState.accessToken}` },
      });
    }
  } finally {
    clearTokens();
  }
}

export async function fetchHealthReady(): Promise<{ ok: boolean; database?: string }> {
  const response = await fetch('/health/ready');
  if (!response.ok) return { ok: false };
  const json = (await response.json()) as { data?: { database?: string } };
  return { ok: true, database: json.data?.database };
}

export async function fetchAdminMe(): Promise<AdminMe> {
  const response = await adminFetch('/api/v1/admin/me');
  return adminMeResponseSchema.parse(await response.json()).data;
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const response = await adminFetch('/api/v1/admin/overview');
  return adminOverviewResponseSchema.parse(await response.json()).data;
}

export async function fetchAdminUsers(params: {
  page: number;
  pageSize: number;
  q?: string;
}): Promise<{ data: AdminUserItem[]; pagination: AdminPagination }> {
  const response = await adminFetch(`/api/v1/admin/users${buildQuery(params)}`);
  return adminUsersResponseSchema.parse(await response.json());
}

export async function fetchAdminUserSessions(userId: string): Promise<AdminSessionItem[]> {
  const response = await adminFetch(`/api/v1/admin/users/${userId}/sessions`);
  return adminUserSessionsResponseSchema.parse(await response.json()).data;
}

export async function revokeAdminSession(sessionId: string) {
  const response = await adminFetch(`/api/v1/admin/sessions/${sessionId}/revoke`, {
    method: 'POST',
  });
  return adminRevokeSessionResponseSchema.parse(await response.json()).data;
}

export async function revokeAllUserSessions(userId: string) {
  const response = await adminFetch(`/api/v1/admin/users/${userId}/sessions/revoke-all`, {
    method: 'POST',
  });
  return adminRevokeAllSessionsResponseSchema.parse(await response.json()).data;
}

export async function fetchAdminLedgers(params: {
  page: number;
  pageSize: number;
  q?: string;
  status: 'ALL' | 'ACTIVE' | 'SETTLING' | 'SETTLED';
}): Promise<{ data: AdminLedgerItem[]; pagination: AdminPagination }> {
  const response = await adminFetch(`/api/v1/admin/ledgers${buildQuery(params)}`);
  return adminLedgersResponseSchema.parse(await response.json());
}

export async function fetchAdminLedgerDetail(ledgerId: string): Promise<AdminLedgerDetail> {
  const response = await adminFetch(`/api/v1/admin/ledgers/${ledgerId}`);
  return adminLedgerDetailResponseSchema.parse(await response.json()).data;
}

export async function fetchAdminExpenses(params: {
  page: number;
  pageSize: number;
  q?: string;
  ledgerId?: string;
  category: 'ALL' | Category;
  splitMode: 'ALL' | 'EQUAL' | 'SHARES' | 'AMOUNT';
  includeDeleted: 'true' | 'false';
}): Promise<{ data: AdminExpenseItem[]; pagination: AdminPagination }> {
  const response = await adminFetch(`/api/v1/admin/expenses${buildQuery(params)}`);
  return adminExpensesResponseSchema.parse(await response.json());
}

export async function fetchAdminSettlements(params: {
  page: number;
  pageSize: number;
  q?: string;
  status: 'ALL' | 'SETTLING' | 'SETTLED';
}): Promise<{ data: AdminSettlementBatchItem[]; pagination: AdminPagination }> {
  const response = await adminFetch(`/api/v1/admin/settlements${buildQuery(params)}`);
  return adminSettlementsResponseSchema.parse(await response.json());
}

export async function fetchAdminAuditLogs(params: {
  page: number;
  pageSize: number;
  q?: string;
  action?: string;
  ledgerId?: string;
}): Promise<{ data: AdminAuditLogItem[]; pagination: AdminPagination }> {
  const response = await adminFetch(`/api/v1/admin/audit-logs${buildQuery(params)}`);
  return adminAuditLogsResponseSchema.parse(await response.json());
}

export async function fetchAdminImages(params: {
  page: number;
  pageSize: number;
  kind: 'ALL' | 'COVER' | 'RECEIPT' | 'AVATAR';
  bound: 'ALL' | 'BOUND' | 'UNBOUND';
}): Promise<{ data: AdminImageItem[]; pagination: AdminPagination }> {
  const response = await adminFetch(`/api/v1/admin/images${buildQuery(params)}`);
  return adminImagesResponseSchema.parse(await response.json());
}

export async function triggerAdminImageCleanup() {
  const response = await adminFetch('/api/v1/admin/images/cleanup', { method: 'POST' });
  return adminImageCleanupResponseSchema.parse(await response.json()).data;
}

export async function fetchAdminImageBlobUrl(imageId: string): Promise<string> {
  const response = await adminFetch(`/api/v1/admin/images/${imageId}`);
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
