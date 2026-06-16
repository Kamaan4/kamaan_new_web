import React, { createContext, useContext, useState, ReactNode, useCallback, useMemo, useEffect } from 'react';
import { authApi } from '../utils/api';

interface CompanyCustomRoleRef {
  id: string;
  name: string;
}

interface User {
  id: string;
  displayId?: string;
  email: string;
  name?: string;
  role: string;
  permissions?: string[];
  companyCustomRoleId?: string | null;
  companyCustomRole?: CompanyCustomRoleRef | null;
}

interface Company {
  id: string;
  name: string;
  currency: string;
}

interface AuthContextType {
  user: User | null;
  company: Company | null;
  token: string | null;
  login: (token: string, user: User, company: Company) => void;
  logout: () => void;
  isAuthenticated: boolean;
  permissions: string[];
  hasPermission: (key: string) => boolean;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const TOKEN_KEY = 'token';
const USER_KEY = 'user';
const COMPANY_KEY = 'company';

function getStoredValue(key: string): string | null {
  return sessionStorage.getItem(key) ?? localStorage.getItem(key);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredValue(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(() => {
    const stored = getStoredValue(USER_KEY);
    return stored ? JSON.parse(stored) : null;
  });
  const [company, setCompany] = useState<Company | null>(() => {
    const stored = getStoredValue(COMPANY_KEY);
    return stored ? JSON.parse(stored) : null;
  });

  const permissions = useMemo(() => {
    const p = user?.permissions;
    if (Array.isArray(p) && p.length) return p;
    if (user?.role === 'OWNER' || user?.role === 'ADMIN') {
      return ['*'];
    }
    return [];
  }, [user]);

  const hasPermission = useCallback(
    (key: string) => {
      if (user?.role === 'OWNER' || user?.role === 'ADMIN') return true;
      if (permissions.includes('*')) return true;
      return permissions.includes(key);
    },
    [permissions, user?.role]
  );

  const login = (newToken: string, newUser: User, newCompany: Company) => {
    setToken(newToken);
    setUser(newUser);
    setCompany(newCompany);
    sessionStorage.setItem(TOKEN_KEY, newToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(newUser));
    sessionStorage.setItem(COMPANY_KEY, JSON.stringify(newCompany));
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(COMPANY_KEY);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setCompany(null);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(COMPANY_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(COMPANY_KEY);
  };

  const refreshSession = useCallback(async () => {
    const t = sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
    if (!t) return;
    try {
      const data = await authApi.me();
      setUser(data.user);
      setCompany(data.company);
      sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
      sessionStorage.setItem(COMPANY_KEY, JSON.stringify(data.company));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const stored = sessionStorage.getItem(USER_KEY) ?? localStorage.getItem(USER_KEY);
    let needsRefresh = true;
    try {
      if (stored) {
        const u = JSON.parse(stored) as User;
        needsRefresh = !Array.isArray(u.permissions);
      }
    } catch {
      needsRefresh = true;
    }
    if (needsRefresh) {
      void refreshSession();
    }
  }, [token, refreshSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        token,
        login,
        logout,
        isAuthenticated: !!token,
        permissions,
        hasPermission,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
