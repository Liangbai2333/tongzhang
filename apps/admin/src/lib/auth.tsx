import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AdminMe } from '@tongzhang/contracts';
import {
  clearTokens,
  fetchAdminMe,
  getStoredRefreshToken,
  loginAdmin,
  logoutAdmin,
  refreshSession,
  setUnauthorizedHandler,
} from './api';

interface AuthContextValue {
  admin: AdminMe | null;
  status: 'checking' | 'authenticated' | 'unauthenticated';
  login: (account: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [admin, setAdmin] = React.useState<AdminMe | null>(null);
  const [status, setStatus] = React.useState<'checking' | 'authenticated' | 'unauthenticated'>(
    'checking',
  );

  React.useEffect(() => {
    setUnauthorizedHandler(() => {
      setAdmin(null);
      setStatus('unauthenticated');
      queryClient.clear();
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  React.useEffect(() => {
    let active = true;
    async function restore() {
      const stored = getStoredRefreshToken();
      if (!stored) {
        if (active) setStatus('unauthenticated');
        return;
      }
      try {
        await refreshSession(stored);
        const me = await fetchAdminMe();
        if (active) {
          setAdmin(me);
          setStatus('authenticated');
        }
      } catch {
        clearTokens();
        if (active) {
          setAdmin(null);
          setStatus('unauthenticated');
        }
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);

  const login = React.useCallback(async (account: string, password: string) => {
    const me = await loginAdmin(account, password);
    setAdmin(me);
    setStatus('authenticated');
  }, []);

  const logout = React.useCallback(async () => {
    await logoutAdmin();
    queryClient.clear();
    setAdmin(null);
    setStatus('unauthenticated');
  }, [queryClient]);

  return (
    <AuthContext.Provider value={{ admin, status, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
