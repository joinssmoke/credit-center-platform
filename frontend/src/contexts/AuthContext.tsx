import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isManager: boolean;
  isAdmin: boolean;
  login: (phone: string, name: string) => Promise<void>;
  loginManager: (login: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const restore = useCallback(async (savedToken: string) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${savedToken}` },
      });
      if (!res.ok) throw new Error('Invalid');
      const data = await res.json();
      setUser(data);
      setToken(savedToken);
    } catch {
      localStorage.removeItem('ck_token');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');

    if (urlToken) {
      localStorage.setItem('ck_token', urlToken);
      const clean = new URL(window.location.href);
      clean.searchParams.delete('token');
      window.history.replaceState({}, '', clean.toString());
      restore(urlToken);
    } else {
      const saved = localStorage.getItem('ck_token');
      if (saved) {
        restore(saved);
      } else {
        setIsLoading(false);
      }
    }
  }, [restore]);

  const login = async (phone: string, name: string) => {
    const res = await fetch('/api/auth/client', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, name }),
    });
    if (!res.ok) {
      const e = await res.json();
      throw new Error(e.error || 'Ошибка входа');
    }
    const data = await res.json();
    setUser(data.user);
    setToken(data.token);
    localStorage.setItem('ck_token', data.token);
  };

  const loginManager = async (loginStr: string, password: string) => {
    const res = await fetch('/api/auth/manager', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: loginStr, password }),
    });
    if (!res.ok) {
      const e = await res.json();
      throw new Error(e.error || 'Неверный логин или пароль');
    }
    const data = await res.json();
    setUser(data.user);
    setToken(data.token);
    localStorage.setItem('ck_token', data.token);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('ck_token');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isManager: user?.role === 'manager',
        isAdmin: user?.role === 'admin',
        login,
        loginManager,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
