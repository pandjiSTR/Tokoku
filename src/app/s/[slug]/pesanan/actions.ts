'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { asBuyer } from '@/db';
import { orders } from '@/db/schema';
import { addOrderToken, orderHistoryCookieName, ORDER_HISTORY_MAX_AGE, parseOrderHistory } from '@/lib/order-history';
import { extractOrderToken, hashToken } from '@/lib/order-token';
import { getStorefront } from '@/lib/tenant';
import { rateGuard, TOO_MANY } from '@/lib/rate-limit';

const enc = encodeURIComponent;

/** Memasukkan token dari tautan/email ke riwayat perangkat, lalu membuka status pesanannya. */
export async function openOrder(slug: string, formData: FormData) {
  const store = await getStorefront(slug);
  if (!(await rateGuard('order-lookup', 10, 600)).ok) {
    redirect(`/s/${slug}/pesanan?error=${enc(TOO_MANY)}`);
  }
  const token = extractOrderToken(String(formData.get('link') ?? ''));
  if (!token) redirect(`/s/${slug}/pesanan?error=${enc('Tautan atau kode pesanan tidak valid.')}`);

  const hash = hashToken(token);
  const found = await asBuyer(hash, async (tx) => {
    const [o] = await tx.select({ id: orders.id }).from(orders)
      .where(and(eq(orders.tokenHash, hash), eq(orders.storeId, store.id))).limit(1);
    return !!o;
  });
  if (!found) redirect(`/s/${slug}/pesanan?error=${enc('Pesanan tidak ditemukan di toko ini. Periksa kembali tautannya.')}`);

  const jar = await cookies();
  jar.set(orderHistoryCookieName(slug), JSON.stringify(addOrderToken(parseOrderHistory(jar.get(orderHistoryCookieName(slug))?.value), token)), {
    httpOnly: true, sameSite: 'lax', path: `/s/${slug}`, maxAge: ORDER_HISTORY_MAX_AGE,
  });
  redirect(`/s/${slug}/pesanan/${token}`);
}
