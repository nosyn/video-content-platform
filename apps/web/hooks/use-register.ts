'use client';
import { useCallback, useState } from 'react';
import { API_BASE } from '../constants';

export function useRegister() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const register = useCallback(
    async (email: string, password: string): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_BASE}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok) {
          let msg = 'Registration failed';
          try {
            const data = await res.json();
            msg = data?.message || msg;
          } catch {
            // ignore
          }
          throw new Error(msg);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { register, loading, error, setError } as const;
}
