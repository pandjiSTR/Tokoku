import type { Metadata } from 'next';
import Link from 'next/link';
import { asUser } from '@/db';
import { getMyStore } from '@/lib/session';
import { listDashboardProducts } from '@/lib/catalog';
import { formatRupiah } from '@/lib/format';
import { Alert } from '@/components/Alert';
import { ProductImage } from '@/components/ProductImage';
import { LinkPending } from '@/components/LinkPending';

export const metadata: Metadata = { title: 'Produk' };

const statusLabel = { active: 'Aktif', draft: 'Draf', archived: 'Arsip' } as const;
const FILTERS = [
  { key: 'semua', label: 'Semua' },
  { key: 'active', label: 'Aktif' },
  { key: 'draft', label: 'Draf' },
  { key: 'archived', label: 'Arsip' },
] as const;
type FilterKey = typeof FILTERS[number]['key'];

export default async function ProdukPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ ok?: string; s?: string }>;
}) {
  const { slug } = await params;
  const { ok, s } = await searchParams;
  const { user, store } = await getMyStore(slug);
  const items = await asUser(user.id, (tx) => listDashboardProducts(tx, store.id));
  const filter: FilterKey = FILTERS.some((f) => f.key === s) ? s as FilterKey : 'semua';
  const visible = filter === 'semua' ? items : items.filter((p) => p.status === filter);

  return (
    <main className="container">
      <div className="row">
        <h1>Produk</h1>
        <Link href={`/dashboard/${slug}/produk/baru`} className="btn btn-sm">Tambah produk</Link>
        <Link href={`/dashboard/${slug}/kategori`} className="btn btn-secondary btn-sm">Kategori</Link>
      </div>
      {ok === 'dihapus' && <Alert kind="info">Produk dihapus.</Alert>}
      <ul className="chips scroll-x" aria-label="Filter status produk">
        {FILTERS.map((f) => (
          <li key={f.key}>
            <Link href={`/dashboard/${slug}/produk?s=${f.key}`} aria-current={f.key === filter ? 'page' : undefined} className={`btn btn-sm ${f.key === filter ? '' : 'btn-secondary'}`}>{f.label}<LinkPending /></Link>
          </li>
        ))}
      </ul>

      {items.length === 0 ? (
        <section className="card empty" aria-label="Belum ada produk">
          <h2>Belum ada produk</h2>
          <p className="muted">Tambahkan produk pertama, lalu ubah statusnya menjadi Aktif agar tampil di toko.</p>
          <Link href={`/dashboard/${slug}/produk/baru`} className="btn">Tambah produk</Link>
        </section>
      ) : visible.length === 0 ? (
        <section className="card empty"><p className="muted">Tidak ada produk dengan status &ldquo;{FILTERS.find((f) => f.key === filter)?.label}&rdquo;.</p></section>
      ) : (
        <section className="stack" aria-label="Daftar produk">
          {visible.map((p) => (
            <Link key={p.id} href={`/dashboard/${slug}/produk/${p.id}`} className="card product-row">
              <ProductImage path={p.cover} alt={p.name} className="thumb" />
              <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                <strong className="ellipsis-block">{p.name}</strong>
                <span>{formatRupiah(p.price)}</span>
                <span className="muted small">Stok {p.stock}</span>
              </div>
              <span className={`badge ${p.status === 'active' ? '' : 'badge-muted'}`}>{statusLabel[p.status]}</span>
              <LinkPending />
            </Link>
          ))}
        </section>
      )}
    </main>
  );
}
