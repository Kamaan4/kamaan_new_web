import React, { createContext, useContext, useState, ReactNode } from 'react';

interface User {
  id: string;
  displayId?: string;
  email: string;
  name?: string;
  role: string;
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

  const login = (newToken: string, newUser: User, newCompany: Company) => {
    setToken(newToken);
    setUser(newUser);
    setCompany(newCompany);
    // Use sessionStorage so each tab can hold a different logged-in account.
    sessionStorage.setItem(TOKEN_KEY, newToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(newUser));
    sessionStorage.setItem(COMPANY_KEY, JSON.stringify(newCompany));
    // Clear old localStorage auth keys to avoid cross-tab token overriding.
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

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        token,
        login,
        logout,
        isAuthenticated: !!token,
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

