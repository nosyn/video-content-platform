'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useSearch } from '../../hooks/use-search';
import { API_BASE } from '../../constants';

export const SearchBox = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const { query, setQuery, results, open, setOpen, loading, error } = useSearch(
    initialQ,
    5,
    500
  );
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Sync local input when external q changes
  useEffect(() => {
    const q = searchParams.get('q') ?? '';
    setQuery(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.get('q')]);

  // Outside click to close popover
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open, setOpen]);

  // Debounced search: update URL after 500ms
  useEffect(() => {
    const t = setTimeout(async () => {
      const params = new URLSearchParams(Array.from(searchParams.entries()));
      if (query) params.set('q', query);
      else params.delete('q');
      router.replace(`${pathname}?${params.toString()}`);
    }, 500);
    return () => clearTimeout(t);
  }, [query, router, pathname, searchParams]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(Array.from(searchParams.entries()));
    if (query) params.set('q', query);
    else params.delete('q');
    router.push(`${pathname}?${params.toString()}`);
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className='relative w-full max-w-xl'>
      <form onSubmit={onSubmit} className='flex items-center gap-2'>
        <div className='relative flex-1'>
          <input
            className='w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-10 py-2 focus:outline-none focus:ring-2 focus:ring-primary'
            placeholder='Search by title or author'
            value={query}
            onFocus={() => query && setOpen(true)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setQuery(e.target.value)
            }
          />
          {/* Search icon inside input */}
          <span className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500'>
            <svg
              width='18'
              height='18'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
            >
              <circle cx='11' cy='11' r='8'></circle>
              <line x1='21' y1='21' x2='16.65' y2='16.65'></line>
            </svg>
          </span>
        </div>
        <button
          type='submit'
          aria-label='Search'
          className='rounded-md border border-zinc-300 dark:border-zinc-700 px-3 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800'
        >
          <svg
            width='18'
            height='18'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
          >
            <circle cx='11' cy='11' r='8'></circle>
            <line x1='21' y1='21' x2='16.65' y2='16.65'></line>
          </svg>
        </button>
      </form>

      {/* Popover */}
      {open && (
        <div className='absolute z-50 mt-2 w-full overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg'>
          <div className='max-h-80 overflow-auto'>
            {loading && (
              <div className='p-3 text-sm text-zinc-500'>Searching…</div>
            )}
            {error && !loading && (
              <div className='p-3 text-sm text-red-600'>{error}</div>
            )}
            {!loading && !error && results && results.length === 0 && (
              <div className='p-3 text-sm text-zinc-500'>No results</div>
            )}
            {!loading && !error && results && results.length > 0 && (
              <ul className='divide-y divide-zinc-200 dark:divide-zinc-800'>
                {results.map((v) => (
                  <li
                    key={v.id}
                    className='p-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                  >
                    <a
                      href={`/watch/${v.id}`}
                      className='flex items-center gap-3'
                      onClick={() => setOpen(false)}
                    >
                      {v.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`${API_BASE}${v.thumbnailUrl}`}
                          alt={v.originalName}
                          className='h-10 w-16 rounded object-cover'
                        />
                      ) : (
                        <div className='h-10 w-16 rounded bg-zinc-200 dark:bg-zinc-800' />
                      )}
                      <div className='flex-1 min-w-0'>
                        <div className='truncate text-sm font-medium'>
                          {v.originalName}
                        </div>
                        {v.owner && (
                          <div className='truncate text-xs text-zinc-500'>
                            Author: {v.owner.name}
                          </div>
                        )}
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
