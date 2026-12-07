import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/Brand';
import { Alert } from '@/components/Alert';
import { LoginForm } from '@/components/AuthForms';
import { login } from './actions';

export const metadata: Metadata = { title: 'Masuk' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ info?: string }> }) {
  const { info } = await searchParams;
  return (
    <main className="container">
      <Brand />
      <div className="stack">
        <h1>Masuk</h1>
        <p className="muted">Kelola toko dan pesananmu dari dashboard.</p>
      </div>
      {info && <Alert kind="info">{info}</Alert>}
      <LoginForm action={login} />
      <p className="muted">Belum punya akun? <Link href="/register">Daftar</Link></p>
    </main>
  );
}
