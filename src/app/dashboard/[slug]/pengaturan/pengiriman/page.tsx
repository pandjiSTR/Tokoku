import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { asUser } from '@/db';
import { pickupSettings, shippingLocalOptions, shippingLocalTiers, storeLocations } from '@/db/schema';
import { getMyStore } from '@/lib/session';
import { ActionForm } from '@/components/ActionForm';
import { LinkPending } from '@/components/LinkPending';
import { StoreLocationForm } from '@/components/StoreLocationForm';
import { SubmitButton } from '@/components/SubmitButton';
import { addTier, deleteTier, saveLocalOptions, saveLocation, savePickup, seedTiers, updateTier } from './actions';

export const metadata: Metadata = { title: 'Pengiriman' };

export default async function PengirimanPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, store } = await getMyStore(slug);
  const d = await asUser(user.id, async (tx) => {
    const [[loc], [opt], tiers, [pickup]] = await Promise.all([
      tx.select().from(storeLocations).where(eq(storeLocations.storeId, store.id)),
      tx.select().from(shippingLocalOptions).where(eq(shippingLocalOptions.storeId, store.id)),
      tx.select().from(shippingLocalTiers).where(eq(shippingLocalTiers.storeId, store.id)).orderBy(asc(shippingLocalTiers.upToKm)),
      tx.select().from(pickupSettings).where(eq(pickupSettings.storeId, store.id)),
    ]);
    return { loc: loc ?? null, opt: opt ?? null, tiers, pickup: pickup ?? null };
  });

  return (
    <main className="container">
      <Link href={`/dashboard/${slug}/pengaturan`} className="muted small">&larr; Pengaturan<LinkPending /></Link>
      <h1>Pengiriman</h1>
      <p className="muted">Pilih kurir toko untuk mengantar ke sekitar toko, atau aktifkan pengambilan sendiri di toko. Keduanya bisa dipakai bersamaan.</p>

      <section className="card stack" aria-labelledby="kurir-toko">
        <h2 id="kurir-toko">Kurir toko</h2>
        <p className="muted small">Jarak dihitung dari lokasi toko ke pin pembeli (garis lurus x faktor koreksi), lalu dicocokkan dengan tarif berjenjang.</p>
        <StoreLocationForm initial={d.loc ? { lat: d.loc.lat, lng: d.loc.lng } : null} action={saveLocation.bind(null, slug)} />

        <h3>Tarif berdasarkan jarak</h3>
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
          <h4>Tambah tarif</h4>
          <div className="grid-2">
            <div className="field"><label htmlFor="n-km">Sampai (km)</label><input id="n-km" name="upToKm" inputMode="decimal" placeholder="3" required /></div>
            <div className="field"><label htmlFor="n-price">Tarif (Rp)</label><input id="n-price" name="price" inputMode="numeric" placeholder="8000" required /></div>
          </div>
          <SubmitButton className="btn btn-secondary btn-block" pendingText="Menyimpan...">Tambah tarif</SubmitButton>
        </ActionForm>

        <ActionForm action={saveLocalOptions.bind(null, slug)} className="stack">
          <h4>Aktifkan kurir toko</h4>
          <div className="grid-2">
            <div className="field"><label htmlFor="radius">Radius maksimal (km)</label><input id="radius" name="radius" inputMode="decimal" defaultValue={Number(d.opt?.maxRadiusKm ?? 10)} required /></div>
            <div className="field"><label htmlFor="correction">Faktor koreksi</label><input id="correction" name="correction" inputMode="decimal" defaultValue={Number(d.opt?.correction ?? 1.3)} required /></div>
          </div>
          <p className="hint">Faktor koreksi 1,3 menyesuaikan selisih jarak lurus dan jarak jalan. Di luar radius, opsi kurir toko tidak ditampilkan ke pembeli.</p>
          <label className="check-row"><input type="checkbox" name="enabled" defaultChecked={d.opt?.enabled ?? false} /><span>Kurir toko aktif di checkout</span></label>
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Simpan pengaturan</SubmitButton>
        </ActionForm>
      </section>

      <section className="card stack" aria-labelledby="pickup">
        <div className="row"><h2 id="pickup">Ambil di toko (pickup)</h2><span className="badge">Gratis ongkir</span></div>
        <p className="muted small">Pembeli mengambil pesanan sendiri. Ongkir Rp0 dan alamat pembeli tidak diminta.</p>
        <p className="muted small">Alamat toko: {store.address || <Link href={`/dashboard/${slug}/pengaturan/profil`}>lengkapi di profil toko<LinkPending /></Link>}</p>
        <ActionForm action={savePickup.bind(null, slug)} className="stack">
          <div className="field"><label htmlFor="instructions">Instruksi pengambilan</label><input id="instructions" name="instructions" maxLength={300} defaultValue={d.pickup?.instructions ?? ''} placeholder="Ambil di Jl. Contoh 1, jam 09.00-17.00" /></div>
          <label className="check-row"><input type="checkbox" name="enabled" defaultChecked={d.pickup?.enabled ?? false} /><span>Pickup aktif di checkout</span></label>
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Simpan pickup</SubmitButton>
        </ActionForm>
      </section>
    </main>
  );
}
