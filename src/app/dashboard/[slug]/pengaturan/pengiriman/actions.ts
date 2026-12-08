'use server';
import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { count, eq } from 'drizzle-orm';
import { asUser, type Tx } from '@/db';
import { pickupSettings, shippingLocalOptions, shippingLocalTiers, storeLocations } from '@/db/schema';
import { errState, okState, type ActionState } from '@/lib/action-state';
import { isValidCoord } from '@/lib/geo';
import { getMyStore } from '@/lib/session';
import { forStore } from '@/lib/tenant';
import { isUuid } from '@/lib/product-form';
import { parseDecimal, parseRupiah } from '@/lib/validation';

const BACK = (slug: string) => `/dashboard/${slug}/pengaturan/pengiriman`;
const DENIED = 'Hanya pemilik toko yang dapat mengubah pengiriman.';

async function run(userId: string, slug: string, prev: ActionState, fn: (tx: Tx) => Promise<string | void>): Promise<ActionState> {
  let err: string | void;
  try { err = await asUser(userId, fn); } catch { err = DENIED; }
  if (err) return errState(prev, err);
  revalidatePath(BACK(slug));
  return okState(prev, 'Perubahan tersimpan.');
}

export async function savePickup(slug: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  const instructions = String(fd.get('instructions') ?? '').trim();
  if (instructions.length > 300) return errState(prev, 'Instruksi maksimal 300 karakter.');
  const enabled = fd.get('enabled') === 'on';
  return run(user.id, slug, prev, async (tx) => {
    await tx.insert(pickupSettings).values({ storeId: store.id, enabled, instructions: instructions || null })
      .onConflictDoUpdate({ target: pickupSettings.storeId, set: { enabled, instructions: instructions || null } });
  });
}

export async function saveLocation(slug: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  const lat = Number(fd.get('lat'));
  const lng = Number(fd.get('lng'));
  if (!isValidCoord(lat, lng)) return errState(prev, 'Titik lokasi harus berada di wilayah Indonesia.');
  return run(user.id, slug, prev, async (tx) => {
    await tx.insert(storeLocations).values({ storeId: store.id, lat, lng })
      .onConflictDoUpdate({ target: storeLocations.storeId, set: { lat, lng, updatedAt: new Date() } });
  });
}

export async function saveLocalOptions(slug: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  const radius = parseDecimal(String(fd.get('radius') ?? ''), 0.5, 50);
  const correction = parseDecimal(String(fd.get('correction') ?? ''), 1, 3);
  if (radius === undefined) return errState(prev, 'Radius maksimal harus 0,5 sampai 50 km.');
  if (correction === undefined) return errState(prev, 'Faktor koreksi harus 1 sampai 3.');
  const enabled = fd.get('enabled') === 'on';
  return run(user.id, slug, prev, async (tx) => {
    if (enabled) {
      const [loc] = await tx.select({ id: storeLocations.storeId }).from(storeLocations).where(eq(storeLocations.storeId, store.id)).limit(1);
      if (!loc) return 'Atur lokasi toko terlebih dahulu sebelum mengaktifkan kurir toko.';
      const [{ n }] = await tx.select({ n: count() }).from(shippingLocalTiers).where(eq(shippingLocalTiers.storeId, store.id));
      if (n === 0) return 'Tambahkan minimal satu tarif jarak sebelum mengaktifkan kurir toko.';
    }
    await tx.insert(shippingLocalOptions).values({ storeId: store.id, enabled, maxRadiusKm: String(radius), correction: String(correction) })
      .onConflictDoUpdate({ target: shippingLocalOptions.storeId, set: { enabled, maxRadiusKm: String(radius), correction: String(correction) } });
  });
}

export async function seedTiers(slug: string, prev: ActionState): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  return run(user.id, slug, prev, async (tx) => {
    await tx.insert(shippingLocalTiers).values([
      { storeId: store.id, upToKm: '3', price: 8000 }, { storeId: store.id, upToKm: '6', price: 12000 }, { storeId: store.id, upToKm: '10', price: 18000 },
    ]).onConflictDoNothing();
  });
}

function tierInput(fd: FormData) {
  const km = parseDecimal(String(fd.get('upToKm') ?? ''), 0.1, 50);
  const price = parseRupiah(String(fd.get('price') ?? ''), 10_000_000);
  return km === undefined || price === undefined || price === null ? null : { km, price };
}

export async function addTier(slug: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  const t = tierInput(fd);
  if (!t) return errState(prev, 'Isi batas jarak (km) dan tarif (Rp) dengan angka.');
  return run(user.id, slug, prev, async (tx) => {
    const dup = await tx.select({ id: shippingLocalTiers.id }).from(shippingLocalTiers).where(forStore(shippingLocalTiers.storeId, store.id, eq(shippingLocalTiers.upToKm, String(t.km)))).limit(1);
    if (dup.length) return 'Sudah ada tarif dengan batas jarak yang sama.';
    await tx.insert(shippingLocalTiers).values({ storeId: store.id, upToKm: String(t.km), price: t.price });
  });
}

export async function updateTier(slug: string, id: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  if (!isUuid(id)) notFound();
  const t = tierInput(fd);
  if (!t) return errState(prev, 'Isi batas jarak (km) dan tarif (Rp) dengan angka.');
  return run(user.id, slug, prev, async (tx) => {
    await tx.update(shippingLocalTiers).set({ upToKm: String(t.km), price: t.price }).where(forStore(shippingLocalTiers.storeId, store.id, eq(shippingLocalTiers.id, id)));
  });
}

export async function deleteTier(slug: string, id: string, prev: ActionState): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  if (!isUuid(id)) notFound();
  return run(user.id, slug, prev, async (tx) => {
    await tx.delete(shippingLocalTiers).where(forStore(shippingLocalTiers.storeId, store.id, eq(shippingLocalTiers.id, id)));
  });
}
