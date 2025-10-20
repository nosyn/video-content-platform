'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '../providers/auth-provider';
import { useLogin } from '../../hooks/use-login';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, loading, error, setError } = useLogin();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { token } = await login(email, password);
      setAuth(token, email);
      alert('Login successful');
      router.replace('/');
    } catch {
      console.error('Login failed');
    }
  };

  return (
    <div className='mx-auto max-w-sm p-6'>
      <h1 className='text-xl font-semibold mb-4'>Login</h1>
      <form onSubmit={onSubmit} className='flex flex-col gap-3'>
        <input
          className='px-3 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent'
          placeholder='Email'
          type='email'
          value={email}
          autoComplete='email'
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setEmail(e.target.value)
          }
          required
        />
        <input
          className='px-3 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent'
          placeholder='Password'
          type='password'
          value={password}
          autoComplete='current-password'
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setPassword(e.target.value)
          }
          required
        />
        {error && <div className='text-sm text-red-600'>{error}</div>}
        <button
          type='submit'
          disabled={loading}
          className='px-4 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50'
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
        <div className='text-sm'>
          Don’t have an account?{' '}
          <a className='underline' href='/register'>
            Register
          </a>
        </div>
      </form>
    </div>
  );
}
