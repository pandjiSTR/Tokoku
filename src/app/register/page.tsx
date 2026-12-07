import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/Brand';
import { RegisterForm } from '@/components/AuthForms';
import { register } from './actions';

export const metadata: Metadata = { title: 'Daftar' };

export default function RegisterPage() {
  return (
    <main className="container">
      <Brand />
      <div className="stack">
        <h1>Buat akun</h1>
        <p className="muted">Daftar dulu, lalu buat toko pertamamu.</p>
      </div>
      <RegisterForm action={register} />
      <p className="muted">Sudah punya akun? <Link href="/login">Masuk</Link></p>
    </main>
  );
}
