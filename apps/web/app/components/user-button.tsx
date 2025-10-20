'use client';
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../providers/auth-provider';

export const UserButton = () => {
  const { token, email, ready, logout } = useAuth();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement | null>(null);
  const router = useRouter();

  React.useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const onLogout = () => {
    logout();
    setOpen(false);
    router.replace('/');
  };

  return (
    <div className='relative' ref={ref}>
      <button
        className='px-3 py-1.5 rounded-md border border-muted-foreground/30 hover:bg-muted/40'
        onClick={() => setOpen((o) => !o)}
      >
        {ready ? (token ? (email ?? 'Account') : 'Sign in') : '…'}
      </button>
      {open && (
        <div className='absolute right-0 mt-2 w-48 rounded-md border bg-background shadow-md p-2 grid gap-1 z-50'>
          {token ? (
            <>
              <div className='px-2 py-1 text-sm text-muted-foreground truncate'>
                {email ?? 'Signed in'}
              </div>
              <button
                className='text-left px-2 py-1 rounded hover:bg-muted/50'
                onClick={onLogout}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                href='/login'
                className='px-2 py-1 rounded hover:bg-muted/50'
                onClick={() => setOpen(false)}
              >
                Log in
              </Link>
              <Link
                href='/register'
                className='px-2 py-1 rounded hover:bg-muted/50'
                onClick={() => setOpen(false)}
              >
                Register
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
};
