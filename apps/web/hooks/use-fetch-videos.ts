import * as React from 'react';
import { API_BASE } from '../constants';

export const useFetchVideos = () => {
  const [videos, setVideos] = React.useState<VideoMeta[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const fetchVideos = async (q?: string) => {
    const base = `${API_BASE}/videos`;
    const url = q ? `${base}?q=${encodeURIComponent(q)}` : base;
    const res = await fetch(url);
    const data = (await res.json()) as VideoMeta[];
    setIsLoading(false);
    // API already filters READY, but guard just in case
    setVideos(data.filter((v) => v.status === 'READY'));
  };

  React.useEffect(() => {
    void fetchVideos();
  }, []);

  return { videos, isLoading };
};
