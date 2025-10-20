'use client';
import { useEffect, useMemo, useRef } from 'react';
import Hls from 'hls.js';
import { API_BASE } from '../../constants';

export type VideoPlayerProps = {
  video: {
    id: string;
    status?: string;
    hlsPath?: string;
  };
  width?: number;
};

export default function VideoPlayer({ video, width = 480 }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsUrl = useMemo(
    () => (video.hlsPath ? `${API_BASE}${video.hlsPath}` : null),
    [video.hlsPath]
  );
  const mp4Url = useMemo(
    () => `${API_BASE}/videos/${video.id}/stream`,
    [video.id]
  );

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    // Only attempt HLS when READY and URL available
    if (video.status === 'READY' && hlsUrl) {
      if (el.canPlayType('application/vnd.apple.mpegurl')) {
        el.src = hlsUrl;
        return;
      }

      // Otherwise use hls.js if supported
      if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(hlsUrl);
        hls.attachMedia(el);
        return () => {
          hls.destroy();
        };
      }
    }

    // Fallback to MP4 stream
    el.src = mp4Url;
  }, [hlsUrl, mp4Url, video.status]);

  return <video className='w-full' ref={videoRef} controls width={width} />;
}
