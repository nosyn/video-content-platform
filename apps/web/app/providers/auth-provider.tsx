'use client';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

type AuthContextType = {
  token: string | null;
  email: string | null;
  ready: boolean; // true after localStorage/token check completes
  setAuth: (t: string | null, e?: string | null) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  function decodeJwtPayload<
    T extends Record<string, unknown> = Record<string, unknown>,
  >(jwt: string): T | null {
    const parts = jwt.split('.');
    if (parts.length !== 3 || typeof parts[1] !== 'string') return null;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const json =
        typeof window === 'undefined'
          ? Buffer.from(base64, 'base64').toString('utf8')
          : decodeURIComponent(
              atob(base64)
                .split('')
                .map(
                  (c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
                )
                .join('')
            );
      return JSON.parse(json) as T;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const t = window.localStorage.getItem('token');
    const e = window.localStorage.getItem('email');
    if (t) {
      // Basic validity: JWT shape + unexpired exp
      const payload = decodeJwtPayload<{ exp?: number; email?: string }>(t);
      const now = Math.floor(Date.now() / 1000);
      const expired = !!payload?.exp && payload.exp < now;
      if (!payload || expired) {
        window.localStorage.removeItem('token');
      } else {
        setToken(t);
        // Prefer stored email, fallback to token payload email if present
        if (e) setEmail(e);
        else if (payload.email) setEmail(payload.email);
      }
    }
    setReady(true);
  }, []);

  const setAuth = useCallback((t: string | null, e?: string | null) => {
    setToken(t);
    if (typeof window !== 'undefined') {
      if (t) window.localStorage.setItem('token', t);
      else window.localStorage.removeItem('token');
      if (typeof e !== 'undefined') {
        setEmail(e);
        if (e) window.localStorage.setItem('email', e);
        else window.localStorage.removeItem('email');
      }
    }
  }, []);

  const logout = useCallback(() => setAuth(null, null), [setAuth]);

  const value = useMemo(
    () => ({ token, email, ready, setAuth, logout }),
    [token, email, ready, setAuth, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
