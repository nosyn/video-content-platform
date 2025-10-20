'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE } from '../constants';

export function useSearch(initialQuery = '', take = 5, debounceMs = 500) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<VideoItem[] | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastFetchId = useRef(0);

  const run = useCallback(
    async (q: string) => {
      setLoading(true);
      setError(null);
      const fid = ++lastFetchId.current;
      try {
        const res = await fetch(
          `${API_BASE}/videos?q=${encodeURIComponent(q)}&take=${take}`
        );
        if (fid !== lastFetchId.current) return; // stale
        if (!res.ok) throw new Error(await res.text());
        const data = (await res.json()) as VideoItem[];
        setResults(data);
        setOpen(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Search failed';
        setError(msg);
        setResults([]);
        setOpen(true);
      } finally {
        if (fid === lastFetchId.current) setLoading(false);
      }
    },
    [take]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      if (!query) {
        setResults(null);
        setOpen(false);
        return;
      }
      void run(query);
    }, debounceMs);
    return () => clearTimeout(t);
  }, [query, run, debounceMs]);

  return { query, setQuery, results, open, setOpen, loading, error } as const;
}
