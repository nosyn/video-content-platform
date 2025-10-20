import * as React from 'react';
import { API_BASE } from '../constants';

export function useVideo(id: string) {
  const [video, setVideo] = React.useState<VideoMeta | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/videos/${id}`);
      if (!res.ok) throw new Error(`Failed ${res.status}`);
      const data = (await res.json()) as VideoMeta;
      setVideo(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  return { video, loading, error, refresh } as const;
}

export function useIncrementView(id: string) {
  return React.useCallback(async () => {
    try {
      await fetch(`${API_BASE}/videos/${id}/view`, { method: 'POST' });
    } catch {
      // ignore view errors
    }
  }, [id]);
}
