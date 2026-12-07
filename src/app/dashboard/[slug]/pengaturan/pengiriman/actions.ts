'use server';
import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { asUser, type Tx } from '@/db';
import { pickupSettings, regions, shippingDefault, shippingGroupAreas, shippingGroups, shippingRates } from '@/db/schema';
import { errState, okState, type ActionState } from '@/lib/action-state';
import { getMyStore } from '@/lib/session';
import { forStore } from '@/lib/tenant';
import { isUuid } from '@/lib/product-form';
import { parseRupiah } from '@/lib/validation';

const BACK = (slug: string) => `/dashboard/${slug}/pengaturan/pengiriman`;
const DENIED = 'Hanya pemilik toko yang dapat mengubah pengiriman.';
const PRICE_ERR = 'Tarif harus berupa angka rupiah, misalnya 18000.';

function price(fd: FormData): number | null {
  const p = parseRupiah(String(fd.get('price') ?? ''), 10_000_000);
  return p === undefined || p === null ? null : p;
}
async function isCity(tx: Tx, code: string) {
  const [r] = await tx.select({ code: regions.code }).from(regions).where(and(eq(regions.code, code), eq(regions.level, 'city'))).limit(1);
  return !!r;
}
async function run(userId: string, slug: string, prev: ActionState, fn: (tx: Tx) => Promise<string | void>): Promise<ActionState> {
  let err: string | void;
  try { err = await asUser(userId, fn); } catch { err = DENIED; }
  if (err) return errState(prev, err);
  revalidatePath(BACK(slug));
  return okState(prev, 'Perubahan tersimpan.');
}

export async function setDefaultRate(slug: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  const p = price(fd);
  if (p === null) return errState(prev, PRICE_ERR);
  const active = fd.get('active') === 'on';
  return run(user.id, slug, prev, async (tx) => {
    await tx.insert(shippingDefault).values({ storeId: store.id, price: p, active })
      .onConflictDoUpdate({ target: shippingDefault.storeId, set: { price: p, active } });
  });
}

export async function upsertRate(slug: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  const p = price(fd);
  if (p === null) return errState(prev, PRICE_ERR);
  const cityCode = String(fd.get('cityCode') ?? '');
  if (!/^\d{2}\.\d{2}$/.test(cityCode)) return errState(prev, 'Pilih provinsi dan kota/kabupaten.');
  const active = fd.has('active') ? fd.get('active') === 'on' : true;
  return run(user.id, slug, prev, async (tx) => {
    if (!(await isCity(tx, cityCode))) return 'Kota tidak valid.';
    await tx.insert(shippingRates).values({ storeId: store.id, cityCode, price: p, active })
      .onConflictDoUpdate({ target: [shippingRates.storeId, shippingRates.cityCode], set: { price: p, active } });
  });
}

export async function deleteRate(slug: string, cityCode: string, prev: ActionState): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  if (!/^\d{2}\.\d{2}$/.test(cityCode)) notFound();
  return run(user.id, slug, prev, async (tx) => {
    await tx.delete(shippingRates).where(forStore(shippingRates.storeId, store.id, eq(shippingRates.cityCode, cityCode)));
  });
}

export async function createGroup(slug: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  const name = String(fd.get('name') ?? '').trim();
  if (name.length < 2 || name.length > 60) return errState(prev, 'Nama grup 2-60 karakter.');
  const p = price(fd);
  if (p === null) return errState(prev, PRICE_ERR);
  return run(user.id, slug, prev, async (tx) => { await tx.insert(shippingGroups).values({ storeId: store.id, name, price: p }); });
}

export async function updateGroup(slug: string, id: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  if (!isUuid(id)) notFound();
  const name = String(fd.get('name') ?? '').trim();
  if (name.length < 2 || name.length > 60) return errState(prev, 'Nama grup 2-60 karakter.');
  const p = price(fd);
  if (p === null) return errState(prev, PRICE_ERR);
  return run(user.id, slug, prev, async (tx) => {
    await tx.update(shippingGroups).set({ name, price: p }).where(forStore(shippingGroups.storeId, store.id, eq(shippingGroups.id, id)));
  });
}

export async function deleteGroup(slug: string, id: string, prev: ActionState): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  if (!isUuid(id)) notFound();
  return run(user.id, slug, prev, async (tx) => {
    await tx.delete(shippingGroups).where(forStore(shippingGroups.storeId, store.id, eq(shippingGroups.id, id)));
  });
}

export async function addGroupArea(slug: string, groupId: string, prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  if (!isUuid(groupId)) notFound();
  const cityCode = String(fd.get('cityCode') ?? '');
  if (!/^\d{2}\.\d{2}$/.test(cityCode)) return errState(prev, 'Pilih provinsi dan kota/kabupaten.');
  return run(user.id, slug, prev, async (tx) => {
    if (!(await isCity(tx, cityCode))) return 'Kota tidak valid.';
    const [dup] = await tx.select().from(shippingGroupAreas).where(forStore(shippingGroupAreas.storeId, store.id, eq(shippingGroupAreas.cityCode, cityCode))).limit(1);
    if (dup) return 'Kota ini sudah masuk grup tarif lain.';
    await tx.insert(shippingGroupAreas).values({ storeId: store.id, groupId, cityCode });
  });
}

export async function removeGroupArea(slug: string, cityCode: string, prev: ActionState): Promise<ActionState> {
  const { user, store } = await getMyStore(slug);
  if (!/^\d{2}\.\d{2}$/.test(cityCode)) notFound();
  return run(user.id, slug, prev, async (tx) => {
    await tx.delete(shippingGroupAreas).where(forStore(shippingGroupAreas.storeId, store.id, eq(shippingGroupAreas.cityCode, cityCode)));
  });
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
