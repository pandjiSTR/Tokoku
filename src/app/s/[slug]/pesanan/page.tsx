import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { and, eq, sql } from 'drizzle-orm';
import { asBuyer } from '@/db';
import { orders } from '@/db/schema';
import { formatDateTime, formatRupiah, statusLabel } from '@/lib/format';
import { orderHistoryCookieName, parseOrderHistory } from '@/lib/order-history';
import { hashToken } from '@/lib/order-token';
import { getStorefront } from '@/lib/tenant';
import { Alert } from '@/components/Alert';
import { SubmitButton } from '@/components/SubmitButton';
import { openOrder } from './actions';

// Halaman berisi tautan rahasia: jangan bocorkan lewat Referer atau mesin pencari.
export const metadata: Metadata = { title: 'Pesanan saya', referrer: 'no-referrer', robots: { index: false, follow: false } };

type Row = { token: string; number: string; status: string; total: number; createdAt: Date };

export default async function OrderHistory({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { slug } = await params;
  const { error } = await searchParams;
  const store = await getStorefront(slug);
  const tokens = parseOrderHistory((await cookies()).get(orderHistoryCookieName(slug))?.value);

  const rows: Row[] = tokens.length === 0 ? [] : await asBuyer(null, async (tx) => {
    await tx.execute(sql`select app_expire_stale_orders(${store.id}::uuid)`);
    const out: Row[] = [];
    for (const token of tokens) {
      const hash = hashToken(token);
      await tx.execute(sql`select set_config('app.order_token_hash', ${hash}, true)`);
      const [o] = await tx.select({
        number: orders.orderNumber, status: orders.status, total: orders.total, createdAt: orders.createdAt,
      }).from(orders).where(and(eq(orders.tokenHash, hash), eq(orders.storeId, store.id))).limit(1);
      if (o) out.push({ token, ...o });
    }
    return out;
  });

  const waHref = store.whatsapp
    ? `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(`Halo ${store.name}, saya ingin menanyakan pesanan saya.`)}`
    : null;

  return (
    <main className="container">
      <div className="stack" style={{ gap: 4 }}>
        <span className="muted">{store.name}</span>
        <h1>Pesanan saya</h1>
      </div>
      <p className="muted small">Daftar pesanan yang dibuat di perangkat ini. Simpan tautan pesanan jika ingin membukanya dari perangkat lain.</p>
      {error && <Alert kind="error">{error}</Alert>}

      {rows.length === 0 ? (
        <section className="card empty">
          <h2>Belum ada pesanan di perangkat ini</h2>
          <p className="muted">Setelah checkout, pesanan Anda akan muncul di sini. Tautan pesanan juga dikirim ke email bila Anda mengisinya.</p>
          <Link href={`/s/${slug}/katalog`} className="btn">Lihat katalog</Link>
        </section>
      ) : (
        <section className="stack" aria-label="Daftar pesanan">
          {rows.map((o) => (
            <Link key={o.token} href={`/s/${slug}/pesanan/${o.token}`} className="card stack link-card" style={{ gap: 6 }}>
              <div className="row">
                <strong>{o.number}</strong>
                <span className={`badge ${['expired', 'rejected', 'cancelled'].includes(o.status) ? 'badge-muted' : o.status === 'awaiting_verification' ? 'badge-demo' : ''}`}>{statusLabel[o.status] ?? o.status}</span>
              </div>
              <span className="muted small">{formatDateTime(o.createdAt)} &middot; {formatRupiah(o.total)}</span>
            </Link>
          ))}
        </section>
      )}

      <section className="card stack" aria-labelledby="buka-pesanan">
        <h2 id="buka-pesanan">Buka lewat tautan/kode pesanan</h2>
        <p className="muted small">Tempel tautan pesanan atau kode 43 karakter dari email/WhatsApp untuk menyimpannya di perangkat ini.</p>
        <form action={openOrder.bind(null, slug)} className="stack">
          <div className="field">
            <label htmlFor="link" className="sr-only">Tautan atau kode pesanan</label>
            <input id="link" name="link" required maxLength={500} placeholder="https://.../pesanan/xxxx" autoComplete="off" />
          </div>
          <SubmitButton className="btn btn-block" pendingText="Membuka...">Buka pesanan</SubmitButton>
        </form>
        {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-block">Tanya toko via WhatsApp</a>}
        <p className="muted small">Tautan hilang? Periksa email pesanan atau hubungi toko &mdash; pemilik toko dapat membantu menemukan nomor pesanan Anda.</p>
      </section>

      <Link href={`/s/${slug}`} className="btn btn-ghost btn-block">Kembali ke toko</Link>
    </main>
  );
}
