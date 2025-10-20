'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useRegister } from '../../hooks/use-register';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const { register, loading, error, setError } = useRegister();

  const validate = () => {
    if (!email.includes('@')) return 'Enter a valid email.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    if (password !== confirm) return 'Passwords do not match.';
    return null;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const v = validate();
    if (v) {
      setError(v);
      return;
    }
    try {
      await register(email, password);
      router.replace('/login');
    } catch {
      console.error('Registration failed');
    }
  };

  return (
    <div className='mx-auto max-w-sm p-6'>
      <h1 className='text-xl font-semibold mb-4'>Register</h1>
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
          autoComplete='new-password'
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setPassword(e.target.value)
          }
          required
        />
        <input
          className='px-3 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent'
          placeholder='Confirm password'
          type='password'
          value={confirm}
          autoComplete='new-password'
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setConfirm(e.target.value)
          }
          required
        />
        {error && <div className='text-sm text-red-600'>{error}</div>}
        <button
          type='submit'
          disabled={loading}
          className='px-4 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50'
        >
          {loading ? 'Creating account…' : 'Create account'}
        </button>
        <div className='text-sm'>
          Already have an account?{' '}
          <a className='underline' href='/login'>
            Login
          </a>
        </div>
      </form>
    </div>
  );
}
