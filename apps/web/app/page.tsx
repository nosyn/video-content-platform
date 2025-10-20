'use client';
import Link from 'next/link';
import { API_BASE } from '../constants';
import { useFetchVideos } from '../hooks/use-fetch-videos';
import { UploadBtn } from './components/upload-button';

export default function Home() {
  const { videos, isLoading } = useFetchVideos();

  return (
    <div className='flex flex-col'>
      <div>
        <UploadBtn />
      </div>
      <div className='mt-4 grid 2xl:grid-cols-4 md:grid-cols-3 sm:grid-cols-2 grid-cols-1 gap-4'>
        {!isLoading &&
          videos.map((v) => (
            <div
              key={v.id}
              className='flex flex-col gap-2 border rounded-md overflow-hidden'
            >
              <Link
                href={`/watch/${v.id}`}
                className='block relative w-full aspect-video bg-muted rounded-md overflow-hidden'
              >
                {v.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`${API_BASE}${v.thumbnailUrl}`}
                    alt={v.originalName}
                    className='object-fill w-full h-full'
                  />
                ) : (
                  <div className='w-full h-full flex items-center justify-center text-sm text-muted-foreground'>
                    <svg viewBox='0 0 24 24' className='w-10 h-10 opacity-50'>
                      <path
                        fill='currentColor'
                        d='M21 19V5a2 2 0 0 0-2-2H5C3.89 3 3 3.9 3 5v14a2 2 0 0 0 2 2h14c1.11 0 2-.9 2-2M8.5 13.5 11 17l3.5-4.5 4.5 6H5l3.5-5.5Z'
                      />
                    </svg>
                  </div>
                )}
              </Link>
              <div className='px-1'>
                <div className='font-medium line-clamp-2'>{v.originalName}</div>
                <div className='text-xs text-muted-foreground flex items-center gap-2'>
                  <span>{typeof v.views === 'number' ? v.views : 0} views</span>
                </div>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
