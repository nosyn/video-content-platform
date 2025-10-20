'use client';
import Link from 'next/link';
import { SearchBox } from './search-box';
import { UserButton } from './user-button';

export const Header = () => {
  return (
    <header className='flex justify-between items-center h-15 bg-slate-400 px-4 top-0 z-50 fixed w-full'>
      <div>
        <Link href='/' className='font-bold'>
          VCP
        </Link>
      </div>
      <SearchBox />
      <UserButton />
    </header>
  );
};
