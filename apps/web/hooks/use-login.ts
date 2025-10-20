'use client';
import { useCallback, useState } from 'react';
import { API_BASE } from '../constants';

export function useLogin() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok) {
          let msg = 'Login failed';
          try {
            const data = await res.json();
            msg = data?.message || msg;
          } catch {
            // ignore body parse errors and fall back to default message
          }
          throw new Error(msg);
        }
        const data = await res.json();
        const token: string | undefined = data?.access_token;
        if (!token) throw new Error('Missing token');
        return { token };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Login failed';
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { login, loading, error, setError } as const;
}
