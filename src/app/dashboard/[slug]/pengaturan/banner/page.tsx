import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { asUser } from '@/db';
import { banners } from '@/db/schema';
import { getMyStore } from '@/lib/session';
import { imageUrl } from '@/lib/image-url';
import { formatDateTime, toWibInput } from '@/lib/format';
import { ActionForm } from '@/components/ActionForm';
import { SubmitButton } from '@/components/SubmitButton';
import { addBanner, deleteBanner, moveBanner, updateBanner } from './actions';

export const metadata: Metadata = { title: 'Banner promosi' };

export default async function BannerPage({ params }: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, store } = await getMyStore(slug);
  const rows = await asUser(user.id, (tx) => tx.select().from(banners).where(eq(banners.storeId, store.id)).orderBy(asc(banners.position), asc(banners.createdAt)));
  const now = Date.now();
  const state = (b: (typeof rows)[number]) =>
    !b.active ? 'Nonaktif' : b.startsAt && b.startsAt.getTime() > now ? `Tayang ${formatDateTime(b.startsAt)}` : b.endsAt && b.endsAt.getTime() < now ? 'Sudah berakhir' : 'Sedang tayang';

  return (
    <main className="container">
      <Link href={`/dashboard/${slug}/pengaturan`} className="muted small">&larr; Pengaturan</Link>
      <h1>Banner promosi</h1>
      <p className="muted">Poster promosi di beranda. Atur jadwal tayang (WIB) dan urutannya. Gambar lebar (rasio sekitar 16:7) tampil paling baik.</p>

      <section className="stack" aria-label="Daftar banner">
        {rows.length === 0 && <div className="card empty"><h2>Belum ada banner</h2><p className="muted">Tambahkan poster promosi pertama di bawah.</p></div>}
        {rows.map((b, i) => (
          <div key={b.id} className="card stack">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(b.imagePath)} alt={b.title ?? 'Banner'} className="banner-img" />
            <span className="badge" style={{ alignSelf: 'flex-start' }}>{state(b)}</span>
            <ActionForm action={updateBanner.bind(null, slug, b.id)} className="stack">
              <div className="field"><label htmlFor={`t-${b.id}`}>Judul (opsional)</label><input id={`t-${b.id}`} name="title" maxLength={80} defaultValue={b.title ?? ''} /></div>
              <div className="field"><label htmlFor={`l-${b.id}`}>Tautan saat diketuk (opsional)</label><input id={`l-${b.id}`} name="link" defaultValue={b.linkUrl ?? ''} placeholder="https://..." /></div>
              <div className="grid-2">
                <div className="field"><label htmlFor={`s-${b.id}`}>Mulai tayang</label><input id={`s-${b.id}`} name="startsAt" type="datetime-local" defaultValue={toWibInput(b.startsAt)} /></div>
                <div className="field"><label htmlFor={`e-${b.id}`}>Selesai tayang</label><input id={`e-${b.id}`} name="endsAt" type="datetime-local" defaultValue={toWibInput(b.endsAt)} /></div>
              </div>
              <label className="check-row"><input type="checkbox" name="active" defaultChecked={b.active} /><span>Aktif</span></label>
              <SubmitButton className="btn btn-secondary btn-block" pendingText="Menyimpan...">Simpan banner</SubmitButton>
            </ActionForm>
            <div className="row">
              <div className="rate-form">
                <ActionForm action={moveBanner.bind(null, slug, b.id, 'up')} quietSuccess><SubmitButton className="btn btn-secondary btn-sm" pendingText="Memindah..." disabled={i === 0}>Naik</SubmitButton></ActionForm>
                <ActionForm action={moveBanner.bind(null, slug, b.id, 'down')} quietSuccess><SubmitButton className="btn btn-secondary btn-sm" pendingText="Memindah..." disabled={i === rows.length - 1}>Turun</SubmitButton></ActionForm>
              </div>
              <ActionForm action={deleteBanner.bind(null, slug, b.id)} quietSuccess><SubmitButton className="btn btn-ghost btn-sm" pendingText="Menghapus...">Hapus</SubmitButton></ActionForm>
            </div>
          </div>
        ))}
      </section>

      <ActionForm action={addBanner.bind(null, slug)} className="card stack" resetOnSuccess>
        <h2>Tambah banner</h2>
        <div className="field"><label htmlFor="file">Gambar</label><input id="file" name="file" type="file" accept="image/jpeg,image/png,image/webp" required /><p className="hint">JPG, PNG, atau WebP, maks. 5 MB. Disarankan rasio 16:7 (lebar), ideal 1600×700 px (min. 1200×525 px).</p></div>
        <div className="field"><label htmlFor="title">Judul (opsional)</label><input id="title" name="title" maxLength={80} /></div>
        <div className="field"><label htmlFor="link">Tautan saat diketuk (opsional)</label><input id="link" name="link" placeholder="https://..." /></div>
        <div className="grid-2">
          <div className="field"><label htmlFor="startsAt">Mulai tayang</label><input id="startsAt" name="startsAt" type="datetime-local" /></div>
          <div className="field"><label htmlFor="endsAt">Selesai tayang</label><input id="endsAt" name="endsAt" type="datetime-local" /></div>
        </div>
        <label className="check-row"><input type="checkbox" name="active" defaultChecked /><span>Aktif</span></label>
        <SubmitButton className="btn btn-block" pendingText="Mengunggah...">Tambah banner</SubmitButton>
      </ActionForm>
    </main>
  );
}
