import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { asUser } from '@/db';
import { pickupSettings, regions, shippingDefault, shippingGroupAreas, shippingGroups, shippingRates } from '@/db/schema';
import { getMyStore } from '@/lib/session';
import { ActionForm } from '@/components/ActionForm';
import { LinkPending } from '@/components/LinkPending';
import { RegionPicker } from '@/components/RegionPicker';
import { SubmitButton } from '@/components/SubmitButton';
import {
  addGroupArea, createGroup, deleteGroup, deleteRate, removeGroupArea, savePickup, setDefaultRate, updateGroup, upsertRate,
} from './actions';

export const metadata: Metadata = { title: 'Pengiriman' };

export default async function PengirimanPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, store } = await getMyStore(slug);

  const d = await asUser(user.id, async (tx) => {
    const [[pickup], [def], rates, groups, areas, provinces] = await Promise.all([
      tx.select().from(pickupSettings).where(eq(pickupSettings.storeId, store.id)),
      tx.select().from(shippingDefault).where(eq(shippingDefault.storeId, store.id)),
      tx.select({ cityCode: shippingRates.cityCode, price: shippingRates.price, active: shippingRates.active, name: regions.name })
        .from(shippingRates).innerJoin(regions, eq(regions.code, shippingRates.cityCode))
        .where(eq(shippingRates.storeId, store.id)).orderBy(asc(regions.name)),
      tx.select().from(shippingGroups).where(eq(shippingGroups.storeId, store.id)).orderBy(asc(shippingGroups.createdAt)),
      tx.select({ groupId: shippingGroupAreas.groupId, cityCode: shippingGroupAreas.cityCode, name: regions.name })
        .from(shippingGroupAreas).innerJoin(regions, eq(regions.code, shippingGroupAreas.cityCode))
        .where(eq(shippingGroupAreas.storeId, store.id)).orderBy(asc(regions.name)),
      tx.select({ code: regions.code, name: regions.name }).from(regions).where(eq(regions.level, 'province')).orderBy(asc(regions.name)),
    ]);
    return { pickup: pickup ?? null, def: def ?? null, rates, groups, areas, provinces };
  });
  const picker = (prefix: string) => (
    <RegionPicker provinces={d.provinces} initialProvince="" initialCity="" initialCities={[]} idPrefix={prefix} />
  );

  return (
    <main className="container">
      <Link href={`/dashboard/${slug}/pengaturan`} className="muted small">&larr; Pengaturan</Link>
      <h1>Pengiriman</h1>
      <nav className="method-tabs" aria-label="Bagian pengaturan pengiriman">
        <Link href={`/dashboard/${slug}/pengaturan/pengiriman`} className="btn btn-sm" aria-current="page">Ekspedisi &amp; pickup<LinkPending /></Link>
        <Link href={`/dashboard/${slug}/pengaturan/kurir-toko`} className="btn btn-secondary btn-sm">Kurir toko<LinkPending /></Link>
      </nav>
      <p className="muted">Tarif ekspedisi ditentukan per kota/kabupaten. Urutan pencocokan: tarif kota, lalu tarif grup, lalu tarif standar. Jika tidak ada yang cocok, pembeli diarahkan menghubungi toko.</p>

      <ActionForm action={setDefaultRate.bind(null, slug)} className="card stack">
        <h2>Tarif standar</h2>
        <div className="field"><label htmlFor="d-price">Tarif (Rp)</label><input id="d-price" name="price" inputMode="numeric" defaultValue={d.def?.price ?? ''} placeholder="25000" required /></div>
        <label className="check-row"><input type="checkbox" name="active" defaultChecked={d.def?.active ?? true} /><span>Berlaku untuk kota lain yang tidak punya tarif khusus</span></label>
        <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Simpan tarif standar</SubmitButton>
      </ActionForm>

      <section className="stack" aria-labelledby="per-kota">
        <h2 id="per-kota">Tarif per kota/kabupaten</h2>
        {d.rates.map((r) => (
          <div key={r.cityCode} className="card stack">
            <strong>{r.name}</strong>
            <ActionForm action={upsertRate.bind(null, slug)} className="rate-form">
              <input type="hidden" name="cityCode" value={r.cityCode} />
              <label htmlFor={`p-${r.cityCode}`} className="sr-only">Tarif {r.name}</label>
              <input id={`p-${r.cityCode}`} name="price" inputMode="numeric" defaultValue={r.price} required />
              <label className="check-row"><input type="checkbox" name="active" defaultChecked={r.active} /><span>Aktif</span></label>
              <SubmitButton className="btn btn-secondary btn-sm" pendingText="Menyimpan...">Simpan</SubmitButton>
            </ActionForm>
            <ActionForm action={deleteRate.bind(null, slug, r.cityCode)} quietSuccess><SubmitButton className="btn btn-ghost btn-sm" pendingText="Menghapus...">Hapus</SubmitButton></ActionForm>
          </div>
        ))}
        <ActionForm action={upsertRate.bind(null, slug)} resetOnSuccess className="card stack">
          <h3>Tambah tarif kota</h3>
          {picker('rate-')}
          <div className="field"><label htmlFor="rate-price">Tarif (Rp)</label><input id="rate-price" name="price" inputMode="numeric" required /></div>
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Tambah tarif kota</SubmitButton>
        </ActionForm>
      </section>

      <ActionForm action={savePickup.bind(null, slug)} className="card stack">
        <h2>Ambil di toko (pickup)</h2>
        <p className="muted small">Pembeli mengambil pesanan sendiri. Ongkir Rp0 dan alamat pembeli tidak diminta.</p>
        <div className="field"><label htmlFor="instructions">Instruksi pengambilan</label><input id="instructions" name="instructions" maxLength={300} defaultValue={d.pickup?.instructions ?? ''} placeholder="Ambil di Jl. Contoh 1, jam 09.00-17.00" /></div>
        <label className="check-row"><input type="checkbox" name="enabled" defaultChecked={d.pickup?.enabled ?? false} /><span>Pickup aktif di checkout</span></label>
        <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Simpan pickup</SubmitButton>
      </ActionForm>

      <section className="stack" aria-labelledby="grup">
        <h2 id="grup">Grup tarif</h2>
        <p className="muted small">Kelompokkan beberapa kota dengan tarif yang sama, misalnya semua kota di Jabodetabek.</p>
        {d.groups.map((g) => (
          <div key={g.id} className="card stack">
            <ActionForm action={updateGroup.bind(null, slug, g.id)} className="stack">
              <div className="field"><label htmlFor={`gn-${g.id}`}>Nama grup</label><input id={`gn-${g.id}`} name="name" defaultValue={g.name} required /></div>
              <div className="field"><label htmlFor={`gp-${g.id}`}>Tarif (Rp)</label><input id={`gp-${g.id}`} name="price" inputMode="numeric" defaultValue={g.price} required /></div>
              <SubmitButton className="btn btn-secondary btn-sm" pendingText="Menyimpan...">Simpan grup</SubmitButton>
            </ActionForm>
            <ul className="chips">
              {d.areas.filter((a) => a.groupId === g.id).map((a) => (
                <li key={a.cityCode}>
                  <ActionForm action={removeGroupArea.bind(null, slug, a.cityCode)} quietSuccess>
                    <SubmitButton className="btn btn-secondary btn-sm" pendingText="Menghapus..." aria-label={`Keluarkan ${a.name} dari grup`}>{a.name} &times;</SubmitButton>
                  </ActionForm>
                </li>
              ))}
            </ul>
            <ActionForm action={addGroupArea.bind(null, slug, g.id)} className="stack">
              {picker(`g-${g.id}-`)}
              <SubmitButton className="btn btn-secondary btn-sm" pendingText="Menyimpan...">Tambah kota ke grup</SubmitButton>
            </ActionForm>
            <ActionForm action={deleteGroup.bind(null, slug, g.id)} quietSuccess><SubmitButton className="btn btn-ghost btn-sm" pendingText="Menghapus...">Hapus grup</SubmitButton></ActionForm>
          </div>
        ))}
        <ActionForm action={createGroup.bind(null, slug)} resetOnSuccess className="card stack">
          <h3>Buat grup baru</h3>
          <div className="field"><label htmlFor="ng-name">Nama grup</label><input id="ng-name" name="name" placeholder="Jabodetabek" required /></div>
          <div className="field"><label htmlFor="ng-price">Tarif (Rp)</label><input id="ng-price" name="price" inputMode="numeric" required /></div>
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Buat grup</SubmitButton>
        </ActionForm>
      </section>
    </main>
  );
}
