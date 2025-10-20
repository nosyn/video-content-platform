import * as React from 'react';
import { API_BASE } from '../constants';

export function useComments(videoId: string, token?: string | null) {
  const [comments, setComments] = React.useState<CommentItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/videos/${videoId}/comments`);
      if (!res.ok) throw new Error(`Failed ${res.status}`);
      const data = (await res.json()) as CommentItem[];
      setComments(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  const addComment = React.useCallback(
    async (content: string) => {
      const res = await fetch(`${API_BASE}/videos/${videoId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        const c = (await res.json()) as CommentItem;
        setComments((prev) => [...prev, c]);
        return c;
      }
      throw new Error(`Failed to add comment (${res.status})`);
    },
    [videoId, token]
  );

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  return { comments, loading, error, refresh, addComment } as const;
}
