import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { asUser } from '@/db';
import { shippingLocalOptions, shippingLocalTiers, storeLocations } from '@/db/schema';
import { getMyStore } from '@/lib/session';
import { ActionForm } from '@/components/ActionForm';
import { LinkPending } from '@/components/LinkPending';
import { StoreLocationForm } from '@/components/StoreLocationForm';
import { SubmitButton } from '@/components/SubmitButton';
import { addTier, deleteTier, saveLocalOptions, saveLocation, seedTiers, updateTier } from './actions';

export const metadata: Metadata = { title: 'Kurir toko' };

export default async function KurirTokoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, store } = await getMyStore(slug);
  const d = await asUser(user.id, async (tx) => {
    const [[loc], [opt], tiers] = await Promise.all([
      tx.select().from(storeLocations).where(eq(storeLocations.storeId, store.id)),
      tx.select().from(shippingLocalOptions).where(eq(shippingLocalOptions.storeId, store.id)),
      tx.select().from(shippingLocalTiers).where(eq(shippingLocalTiers.storeId, store.id)).orderBy(asc(shippingLocalTiers.upToKm)),
    ]);
    return { loc: loc ?? null, opt: opt ?? null, tiers };
  });

  return (
    <main className="container">
      <Link href={`/dashboard/${slug}/pengaturan`} className="muted small">&larr; Pengaturan</Link>
      <h1>Kurir toko</h1>
      <nav className="method-tabs" aria-label="Bagian pengaturan pengiriman">
        <Link href={`/dashboard/${slug}/pengaturan/pengiriman`} className="btn btn-secondary btn-sm">Ekspedisi &amp; pickup<LinkPending /></Link>
        <Link href={`/dashboard/${slug}/pengaturan/kurir-toko`} className="btn btn-sm" aria-current="page">Kurir toko<LinkPending /></Link>
      </nav>
      <p className="muted">Antar sendiri ke pembeli di sekitar toko. Jarak dihitung dari lokasi toko ke pin pembeli (garis lurus x faktor koreksi), lalu dicocokkan dengan tarif berjenjang.</p>

      <StoreLocationForm initial={d.loc ? { lat: d.loc.lat, lng: d.loc.lng } : null} action={saveLocation.bind(null, slug)} />

      <section className="card stack" aria-labelledby="tarif">
        <h2 id="tarif">Tarif berdasarkan jarak</h2>
        {d.tiers.length === 0 ? (
          <div className="stack">
            <p className="muted">Belum ada tarif. Isi contoh (0-3 km Rp8.000, 3-6 km Rp12.000, 6-10 km Rp18.000), lalu sesuaikan.</p>
            <ActionForm action={seedTiers.bind(null, slug)} quietSuccess><SubmitButton className="btn btn-secondary btn-block" pendingText="Menyimpan...">Isi tarif contoh</SubmitButton></ActionForm>
          </div>
        ) : d.tiers.map((t) => (
          <div key={t.id} className="stack">
            <ActionForm action={updateTier.bind(null, slug, t.id)} className="rate-form">
              <label htmlFor={`k-${t.id}`} className="sr-only">Sampai jarak (km)</label>
              <span className="muted small">Sampai</span>
              <input id={`k-${t.id}`} name="upToKm" inputMode="decimal" defaultValue={Number(t.upToKm)} required style={{ width: 70 }} />
              <span className="muted small">km: Rp</span>
              <label htmlFor={`p-${t.id}`} className="sr-only">Tarif</label>
              <input id={`p-${t.id}`} name="price" inputMode="numeric" defaultValue={t.price} required />
              <SubmitButton className="btn btn-secondary btn-sm" pendingText="Menyimpan...">Simpan</SubmitButton>
            </ActionForm>
            <ActionForm action={deleteTier.bind(null, slug, t.id)} quietSuccess><SubmitButton className="btn btn-ghost btn-sm" pendingText="Menghapus...">Hapus tarif ini</SubmitButton></ActionForm>
          </div>
        ))}
        <ActionForm action={addTier.bind(null, slug)} resetOnSuccess className="stack">
          <h3>Tambah tarif</h3>
          <div className="grid-2">
            <div className="field"><label htmlFor="n-km">Sampai (km)</label><input id="n-km" name="upToKm" inputMode="decimal" placeholder="3" required /></div>
            <div className="field"><label htmlFor="n-price">Tarif (Rp)</label><input id="n-price" name="price" inputMode="numeric" placeholder="8000" required /></div>
          </div>
          <SubmitButton className="btn btn-secondary btn-block" pendingText="Menyimpan...">Tambah tarif</SubmitButton>
        </ActionForm>
      </section>

      <ActionForm action={saveLocalOptions.bind(null, slug)} className="card stack">
        <h2>Aktifkan kurir toko</h2>
        <div className="grid-2">
          <div className="field"><label htmlFor="radius">Radius maksimal (km)</label><input id="radius" name="radius" inputMode="decimal" defaultValue={Number(d.opt?.maxRadiusKm ?? 10)} required /></div>
          <div className="field"><label htmlFor="correction">Faktor koreksi</label><input id="correction" name="correction" inputMode="decimal" defaultValue={Number(d.opt?.correction ?? 1.3)} required /></div>
        </div>
        <p className="hint">Faktor koreksi 1,3 menyesuaikan selisih jarak lurus dan jarak jalan. Di luar radius, opsi kurir toko tidak ditampilkan ke pembeli.</p>
        <label className="check-row"><input type="checkbox" name="enabled" defaultChecked={d.opt?.enabled ?? false} /><span>Kurir toko aktif di checkout</span></label>
        <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Simpan pengaturan</SubmitButton>
      </ActionForm>
    </main>
  );
}
