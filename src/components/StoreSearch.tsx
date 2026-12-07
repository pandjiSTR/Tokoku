'use client';
import { usePathname, useSearchParams } from 'next/navigation';

export function StoreSearch({ slug }: { slug: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  if (pathname.startsWith('/checkout') || pathname.startsWith('/pesanan/') || pathname.includes('/checkout') || pathname.includes('/pesanan/')) return null;
  const pv = searchParams?.get('pv');
  const demo = searchParams?.get('demo');

  return (
    <div className="topbar-inner">
      <form action={`/s/${slug}/katalog`} method="get" role="search" className="search-form">
        <label htmlFor="q" className="sr-only">Cari produk</label>
        <input id="q" name="q" type="search" placeholder="Cari produk" autoComplete="off" defaultValue={searchParams?.get('q') ?? ''} />
        {pv && <input type="hidden" name="pv" value={pv} />}
        {demo && <input type="hidden" name="demo" value={demo} />}
        <button type="submit" className="btn btn-sm">Cari</button>
      </form>
    </div>
  );
}
