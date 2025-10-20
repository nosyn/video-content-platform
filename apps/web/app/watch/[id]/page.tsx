'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import { API_BASE } from '../../../constants';
import { useAuth } from '../../providers/auth-provider';
import { useVideo, useIncrementView } from '../../../hooks/use-video';
import { useComments } from '../../../hooks/use-comments';
import { useParams } from 'next/navigation';

export default function WatchPage() {
  const { id } = useParams() as { id: string };
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [newComment, setNewComment] = useState('');
  const { token } = useAuth();
  const { video } = useVideo(id);
  const { comments, addComment } = useComments(id, token);
  const incrementView = useIncrementView(id);

  const hlsUrl = useMemo(
    () => (video?.hlsPath ? `${API_BASE}${video.hlsPath}` : null),
    [video?.hlsPath]
  );
  const mp4Url = useMemo(() => `${API_BASE}/videos/${id}/stream`, [id]);

  useEffect(() => {
    void incrementView();
  }, [incrementView]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (video?.status === 'READY' && hlsUrl) {
      if (el.canPlayType('application/vnd.apple.mpegurl')) {
        el.src = hlsUrl;
        return;
      }
      if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(hlsUrl);
        hls.attachMedia(el);
        return () => hls.destroy();
      }
    }
    el.src = mp4Url;
  }, [hlsUrl, mp4Url, video?.status]);

  const submitComment = async () => {
    const content = newComment.trim();
    if (!content) return;
    await addComment(content);
    setNewComment('');
  };

  if (!video) return <div>Loading…</div>;

  return (
    <div className='max-w-4xl mx-auto grid gap-4'>
      <div className='w-full'>
        <video ref={videoRef} className='w-full' controls />
      </div>
      <div>
        <h1 className='text-xl font-semibold'>{video.originalName}</h1>
        <div className='text-sm text-muted-foreground'>
          {typeof video.views === 'number' ? video.views : 0} views ·{' '}
          {new Date(video.createdAt).toLocaleString()}
        </div>
      </div>
      <div className='grid gap-2'>
        <h2 className='font-medium'>Comments</h2>
        <div className='grid gap-3'>
          {comments.map((c) => (
            <div key={c.id} className='border rounded p-2'>
              <div className='text-sm'>
                <span className='font-medium'>
                  {c.author.name ?? c.author.email}
                </span>{' '}
                <span className='text-muted-foreground'>
                  {new Date(c.createdAt).toLocaleString()}
                </span>
              </div>
              <div className='text-sm'>{c.content}</div>
            </div>
          ))}
        </div>
        <div className='flex gap-2'>
          <input
            type='text'
            className='flex-1 px-3 py-2 rounded border border-muted-foreground/30'
            placeholder='Add a comment'
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
          />
          <button
            onClick={submitComment}
            className='px-4 py-2 rounded border border-muted-foreground/30'
          >
            Comment
          </button>
        </div>
      </div>
    </div>
  );
}
