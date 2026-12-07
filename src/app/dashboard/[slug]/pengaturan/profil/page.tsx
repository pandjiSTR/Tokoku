import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { asAnon, asUser } from '@/db';
import { regions, socialLinks } from '@/db/schema';
import { getMyStore } from '@/lib/session';
import { ActionForm } from '@/components/ActionForm';
import { RegionPicker } from '@/components/RegionPicker';
import { SubmitButton } from '@/components/SubmitButton';
import { SOCIAL_LABEL, SOCIAL_PLATFORMS } from '@/lib/validation';
import { updateProfile } from './actions';
import { updateContact } from '../kontak/actions';
import { updateSocials } from '../sosial/actions';

export const metadata: Metadata = { title: 'Profil, kontak & media sosial' };

export default async function ProfilPage({ params }: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, store } = await getMyStore(slug);

  const [{ provinces, cities }, rows] = await Promise.all([
    asAnon(async (tx) => {
      const [provinces, cities] = await Promise.all([
        tx.select({ code: regions.code, name: regions.name }).from(regions)
          .where(eq(regions.level, 'province')).orderBy(asc(regions.name)),
        store.provinceCode
          ? tx.select({ code: regions.code, name: regions.name }).from(regions)
              .where(eq(regions.parentCode, store.provinceCode)).orderBy(asc(regions.name))
          : Promise.resolve([]),
      ]);
      return { provinces, cities };
    }),
    asUser(user.id, (tx) => tx.select().from(socialLinks).where(eq(socialLinks.storeId, store.id))),
  ]);
  const current = Object.fromEntries(rows.map((r) => [r.platform, r.url]));

  return (
    <main className="container">
      <Link href={`/dashboard/${slug}/pengaturan`} className="muted small">&larr; Pengaturan</Link>
      <h1>Profil, kontak &amp; media sosial</h1>

      <section className="card stack">
        <h2>Profil toko</h2>
        <ActionForm action={updateProfile.bind(null, slug)} className="stack">
          <div className="field">
            <label htmlFor="name">Nama toko</label>
            <input id="name" name="name" defaultValue={store.name} required />
          </div>
          <div className="field">
            <label htmlFor="description">Deskripsi singkat</label>
            <textarea id="description" name="description" rows={3} maxLength={500} defaultValue={store.description ?? ''} />
          </div>
          <div className="field">
            <label htmlFor="address">Alamat lengkap</label>
            <textarea id="address" name="address" rows={2} maxLength={250} defaultValue={store.address ?? ''} />
          </div>
          <RegionPicker
            provinces={provinces}
            initialProvince={store.provinceCode ?? ''}
            initialCity={store.cityCode ?? ''}
            initialCities={cities}
          />
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Simpan profil</SubmitButton>
        </ActionForm>
      </section>

      <section className="card stack">
        <h2>Kontak &amp; WhatsApp</h2>
        <ActionForm action={updateContact.bind(null, slug)} className="stack">
          <div className="field">
            <label htmlFor="whatsapp">Nomor WhatsApp</label>
            <input id="whatsapp" name="whatsapp" inputMode="tel" placeholder="081234567890" defaultValue={store.whatsapp ?? ''} />
            <p className="hint">Boleh diawali 0 atau 62. Disimpan dalam format internasional (62...).</p>
          </div>
          <div className="field">
            <label htmlFor="email">Email toko</label>
            <input id="email" name="email" type="email" defaultValue={store.email ?? ''} />
          </div>
          <div className="field">
            <label htmlFor="waGreeting">Pesan sapaan WhatsApp</label>
            <input id="waGreeting" name="waGreeting" maxLength={200} placeholder="Halo, saya mau tanya produk..." defaultValue={store.waGreeting ?? ''} />
            <p className="hint">Teks awal yang terisi saat pembeli menekan tombol WhatsApp.</p>
          </div>
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Simpan kontak</SubmitButton>
        </ActionForm>
      </section>

      <section className="card stack">
        <h2>Media sosial</h2>
        <ActionForm action={updateSocials.bind(null, slug)} className="stack">
          {SOCIAL_PLATFORMS.map((p) => (
            <div className="field" key={p}>
              <label htmlFor={p}>{SOCIAL_LABEL[p]}</label>
              <input id={p} name={p} defaultValue={current[p] ?? ''}
                placeholder={p === 'instagram' || p === 'tiktok' ? '@namaakun atau tautan' : 'https://...'} autoCapitalize="none" />
            </div>
          ))}
          <p className="hint">Kosongkan kolom untuk menghapus tautan.</p>
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Simpan media sosial</SubmitButton>
        </ActionForm>
      </section>
    </main>
  );
}
