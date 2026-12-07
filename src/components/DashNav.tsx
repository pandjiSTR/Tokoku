'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LinkPending } from '@/components/LinkPending';

export function DashNav({ slug, pendingCount = 0 }: { slug: string; pendingCount?: number }) {
  const path = usePathname();
  const items = [
    { href: `/dashboard/${slug}`, label: 'Ringkasan', active: path === `/dashboard/${slug}`, count: 0 },
    { href: `/dashboard/${slug}/pesanan`, label: 'Pesanan', active: path.startsWith(`/dashboard/${slug}/pesanan`), count: pendingCount },
    { href: `/dashboard/${slug}/produk`, label: 'Produk', active: path.startsWith(`/dashboard/${slug}/produk`) || path.startsWith(`/dashboard/${slug}/kategori`), count: 0 },
    { href: `/dashboard/${slug}/pengaturan`, label: 'Pengaturan', active: path.startsWith(`/dashboard/${slug}/pengaturan`), count: 0 },
  ];
  return (
    <nav className="bottom-nav" aria-label="Navigasi dashboard">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.active ? 'page' : undefined} className={i.active ? 'active' : ''}>
          {i.label}
          {i.count > 0 && <span className="badge" style={{ marginLeft: 6 }}>{i.count}</span>}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}
