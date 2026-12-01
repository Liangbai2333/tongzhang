import * as SecureStore from 'expo-secure-store';
import { endpoints } from '@tongzhang/contracts';
import { createAuthSession } from './auth-session';
import { requestJson } from './http';
const KEY = 'tongzhang.session.refresh-token';
// Kept on globalThis so a dev Fast Refresh that re-runs this module (e.g. after the shared
// contracts package rebuilds) reuses the live session instead of forking a second, empty one
// that business requests would read while login still writes to the original.
const holder = globalThis as { __tongzhangSessionToken?: ReturnType<typeof createAuthSession> };
export const sessionToken = (holder.__tongzhangSessionToken ??= createAuthSession({
  read: () => SecureStore.getItemAsync(KEY),
  save: (token) =>
    SecureStore.setItemAsync(KEY, token, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  clear: () => SecureStore.deleteItemAsync(KEY),
  refresh: async (refreshToken) =>
    (
      await requestJson(endpoints.refresh.path, endpoints.refresh.response, {
        method: 'POST',
        body: { refreshToken },
      })
    ).data,
}));
