'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useUploadVideo } from '../../hooks/use-upload-video';
import { useAuth } from '../providers/auth-provider';

export default function UploadPage() {
  const { token, ready } = useAuth();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);

  const { status, progress, error, upload, reset } = useUploadVideo({
    token,
  });

  useEffect(() => {
    if (!ready) return;
    if (!token) router.replace('/login');
  }, [ready, token, router]);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    reset();
  };

  const onStart = async () => {
    if (!file) return;
    await upload(file, {
      title: title.trim() || undefined,
      description: description.trim() || undefined,
      isPublic,
    });
  };

  return (
    <div className='mx-auto max-w-lg p-6'>
      <h1 className='text-xl font-semibold mb-4'>Upload a video</h1>

      <div className='flex flex-col gap-3'>
        <div className='grid gap-2'>
          <label className='text-sm font-medium'>Title</label>
          <input
            type='text'
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder='Amazing video title'
            className='px-3 py-2 rounded-md border border-muted-foreground/20 bg-background'
          />
        </div>
        <div className='grid gap-2'>
          <label className='text-sm font-medium'>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='Optional description'
            className='px-3 py-2 rounded-md border border-muted-foreground/20 bg-background min-h-24'
          />
        </div>
        <label className='inline-flex items-center gap-2 text-sm'>
          <input
            type='checkbox'
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
          />
          Public
        </label>
        <label className='flex flex-col gap-2 p-6 border-2 border-dashed border-muted-foreground/40 rounded-lg hover:border-muted-foreground/60 transition-colors cursor-pointer bg-muted/10'>
          <div className='flex flex-col items-center gap-2 text-center'>
            <svg
              className='w-12 h-12 text-muted-foreground/60'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12'
              />
            </svg>
            <div className='text-sm font-medium'>
              {file ? file.name : 'Choose a video file'}
            </div>
            <div className='text-xs text-muted-foreground'>
              Click to browse • MP4 format only
            </div>
          </div>
          <input
            type='file'
            accept='video/mp4'
            onChange={onFileChange}
            className='hidden'
          />
        </label>

        <div className='flex items-center gap-2'>
          <button
            className='px-4 py-2 rounded-md border border-muted-foreground/20 hover:bg-muted/30 disabled:opacity-50'
            disabled={!file || status === 'uploading'}
            onClick={onStart}
          >
            {status === 'uploading' ? 'Uploading…' : 'Start upload'}
          </button>
          {status === 'done' && (
            <button
              className='px-3 py-2 text-sm rounded-md border border-muted-foreground/20 hover:bg-muted/30'
              onClick={() => router.push('/')}
            >
              Go to Home
            </button>
          )}
        </div>

        {status !== 'idle' && (
          <div className='text-sm'>
            Status: <span className='font-mono'>{status}</span>
          </div>
        )}

        {status === 'uploading' && (
          <div className='w-full h-2 rounded bg-muted'>
            <div
              className='h-2 rounded bg-primary transition-all'
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {error && <div className='text-sm text-red-600'>{error}</div>}
      </div>
    </div>
  );
}
