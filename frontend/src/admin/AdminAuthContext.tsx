import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { adminAuthApi } from './api';
import type { AdminAuthState } from './types';

type AdminAuthContextValue = {
  auth: AdminAuthState;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AdminAuthState>({ status: 'loading' });

  const refresh = useCallback(async () => {
    try {
      const data = await adminAuthApi.check();
      if (data.logged_in && data.username) {
        setAuth({ status: 'authenticated', username: data.username });
      } else {
        setAuth({ status: 'guest' });
      }
    } catch {
      setAuth({ status: 'guest' });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await adminAuthApi.login(username, password);
    setAuth({ status: 'authenticated', username: data.username });
  }, []);

  const logout = useCallback(async () => {
    await adminAuthApi.logout();
    setAuth({ status: 'guest' });
  }, []);

  const value = useMemo(
    () => ({ auth, login, logout, refresh }),
    [auth, login, logout, refresh],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
}
