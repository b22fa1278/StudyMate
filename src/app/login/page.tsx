import type { Metadata } from 'next';
import LoginForm from './LoginForm';

export const metadata: Metadata = { title: 'Нэвтрэх' };

export default function LoginPage({ searchParams }: { searchParams: { next?: string; error?: string; mode?: string } }) {
  return <LoginForm next={searchParams.next ?? '/today'} error={searchParams.error} initialMode={searchParams.mode === 'signup' ? 'signup' : 'signin'} />;
}
