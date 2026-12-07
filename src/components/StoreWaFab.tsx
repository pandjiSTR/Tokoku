'use client';
import { usePathname } from 'next/navigation';

export function StoreWaFab({ href }: { href: string | null }) {
  const pathname = usePathname();
  // Sembunyikan FAB di alur pembayaran dan halaman produk: halaman produk sudah punya CTA WhatsApp sendiri.
  if (pathname.includes('/checkout') || pathname.includes('/pesanan/') || /\/s\/[^/]+\/produk\/[^/]+/.test(pathname)) return null;
  if (!href) return null;

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="wa-fab" aria-label="Chat WhatsApp toko">Chat WhatsApp</a>
  );
}
