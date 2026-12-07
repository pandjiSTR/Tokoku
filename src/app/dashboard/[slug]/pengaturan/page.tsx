import type { Metadata } from 'next';
import Link from 'next/link';
import { getMyStore } from '@/lib/session';
import { LinkPending } from '@/components/LinkPending';

export const metadata: Metadata = { title: 'Pengaturan' };

export default async function Pengaturan({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await getMyStore(slug);
  const base = `/dashboard/${slug}/pengaturan`;
  const groups = [
    {
      label: 'Toko',
      items: [
        { href: `${base}/profil`, title: 'Profil, kontak & media sosial', text: 'Nama, alamat, WhatsApp, email, dan tautan sosial' },
        { href: `/dashboard/${slug}/mulai`, title: 'Panduan setup', text: 'Langkah demi langkah menyiapkan toko' },
      ],
    },
    {
      label: 'Tampilan',
      items: [
        { href: `${base}/tampilan`, title: 'Tampilan toko', text: 'Warna, font, logo, favicon, dan urutan beranda' },
        { href: `${base}/banner`, title: 'Banner promosi', text: 'Poster beranda dengan jadwal tayang' },
      ],
    },
    {
      label: 'Penjualan',
      items: [
        { href: `${base}/pembayaran`, title: 'Pembayaran', text: 'Rekening bank dan QRIS' },
        { href: `${base}/pengiriman`, title: 'Pengiriman', text: 'Ekspedisi, pickup, dan kurir toko antar sendiri' },
      ],
    },
  ];
  return (
    <main className="container">
      <h1>Pengaturan</h1>
      <div className="stack">
        {groups.map((group) => (
          <section key={group.label} className="stack">
            <h2 className="muted small">{group.label}</h2>
            {group.items.map((a) => (
              <Link key={a.href} href={a.href} className="card link-card">
                <strong>{a.title}<LinkPending /></strong>
                <span className="muted small">{a.text}</span>
              </Link>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
