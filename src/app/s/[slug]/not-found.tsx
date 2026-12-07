'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function NotFound() {
  // not-found.tsx tidak menerima params; ambil slug dari pathname saat ini.
  const slug = usePathname().match(/^\/s\/([a-z0-9-]+)/)?.[1];
  return (
    <main className="container">
      <div className="card empty">
        <h1>Halaman tidak ditemukan</h1>
        <p className="muted">Produk atau halaman ini tidak tersedia, atau sudah tidak dijual.</p>
        <Link href={slug ? `/s/${slug}` : '/'} className="btn">Kembali ke toko</Link>
      </div>
    </main>
  );
}
