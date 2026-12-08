'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { asBuyer } from '@/db';
import { cartCookieName, parseCart } from '@/lib/cart';
import { addOrderToken, orderHistoryCookieName, ORDER_HISTORY_MAX_AGE, parseOrderHistory } from '@/lib/order-history';
import { createOrder, newOrderToken, OrderError } from '@/lib/orders';
import { getStorefront } from '@/lib/tenant';
import { normalizeWhatsapp } from '@/lib/validation';
import { buyerOrderCreated, ownerNewOrder } from '@/lib/messages';
import { appUrl, notify } from '@/lib/notify';
import { rateGuard, TOO_MANY } from '@/lib/rate-limit';
import { errState, formValues, zodFields, type ActionState } from '@/lib/action-state';

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  whatsapp: z.string().trim().max(30),
  email: z.string().trim().max(120).default(''),
  paymentMethodId: z.string().uuid(),
  shippingMethod: z.enum(['courier', 'local', 'pickup']).default('courier'),
  provinceCode: z.string().regex(/^\d{2}$/).optional(),
  cityCode: z.string().regex(/^\d{2}\.\d{2}$/).optional(),
  districtCode: z.string().regex(/^\d{2}\.\d{2}\.\d{2}$/).optional(),
  address: z.string().trim().max(300).default(''),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
});

const FIELD_LABEL: Record<string, string> = {
  name: 'Nama wajib 2-80 karakter.',
  whatsapp: 'Nomor WhatsApp tidak valid. Contoh: 081234567890.',
  email: 'Format email tidak valid.',
  paymentMethodId: 'Pilih metode pembayaran.',
  shippingMethod: 'Pilih metode pengiriman.',
  provinceCode: 'Pilih provinsi.',
  cityCode: 'Pilih kota/kabupaten.',
  districtCode: 'Pilih kecamatan.',
  address: 'Alamat minimal 8 karakter.',
};

export async function placeOrder(slug: string, prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData);
  const store = await getStorefront(slug);
  // Per klien, dan batas global per toko (tetap melindungi jika header IP tidak dipercaya)
  if (!(await rateGuard('checkout', 10, 600)).ok || !(await rateGuard('checkout-store', 60, 600, store.id)).ok) return errState(prev, TOO_MANY, undefined, values);

  const parsed = schema.safeParse(values);
  if (!parsed.success) return errState(prev, 'Periksa kembali isian Anda. Semua kolom bertanda wajib diisi.', zodFields(parsed.error.issues, FIELD_LABEL), values);
  const v = parsed.data;
  const whatsapp = normalizeWhatsapp(v.whatsapp);
  if (!whatsapp) return errState(prev, 'Nomor WhatsApp tidak valid.', { whatsapp: FIELD_LABEL.whatsapp }, values);
  if (v.shippingMethod === 'courier' && (!v.provinceCode || !v.cityCode || !v.districtCode || v.address.length < 8)) {
    return errState(prev, 'Lengkapi alamat pengiriman.', { address: FIELD_LABEL.address }, values);
  }
  if (v.email && !z.string().email().safeParse(v.email).success) return errState(prev, 'Format email tidak valid.', { email: FIELD_LABEL.email }, values);

  const jar = await cookies();
  const items = parseCart(jar.get(cartCookieName(slug))?.value).map((i) => ({ productId: i.p, qty: i.q }));
  const { token, hash } = newOrderToken();

  let failure: string | null = null;
  let result: Awaited<ReturnType<typeof createOrder>> | null = null;
  try {
    result = await asBuyer(hash, (tx) => createOrder(tx, {
      storeId: store.id, items, tokenHash: hash, paymentMethodId: v.paymentMethodId,
      buyer: { name: v.name, whatsapp, email: v.email || null },
      address: v.shippingMethod === 'pickup' ? null : { provinceCode: v.provinceCode, cityCode: v.cityCode, districtCode: v.districtCode, text: v.address },
      shipping: { method: v.shippingMethod, lat: v.lat, lng: v.lng },
    }));
  } catch (e) {
    failure = e instanceof OrderError ? e.message : 'Pesanan gagal dibuat. Coba lagi.';
    if (!(e instanceof OrderError)) console.error('placeOrder', e);
  }
  if (failure || !result) return errState(prev, failure ?? 'Pesanan gagal dibuat. Coba lagi.', undefined, values);

  jar.set(cartCookieName(slug), '', { path: `/s/${slug}`, maxAge: 0 });
  // Riwayat hanya di perangkat ini: token mentah tidak pernah masuk database maupun URL cookie.
  jar.set(orderHistoryCookieName(slug), JSON.stringify(addOrderToken(parseOrderHistory(jar.get(orderHistoryCookieName(slug))?.value), token)), {
    httpOnly: true, sameSite: 'lax', path: `/s/${slug}`, maxAge: ORDER_HISTORY_MAX_AGE,
  });

  const base = appUrl();
  const o = { orderNumber: result.orderNumber, total: result.total, buyerName: v.name };
  const own = ownerNewOrder(store.name, o, base ? `${base}/dashboard/${slug}/pesanan` : null);
  await notify({ storeId: store.id, orderId: result.orderId, to: store.email, template: 'owner_new_order', ...own });
  if (v.email) {
    const m = buyerOrderCreated(store.name, o, base ? `${base}/s/${slug}/pesanan/${token}` : null);
    await notify({ storeId: store.id, orderId: result.orderId, to: v.email, template: 'buyer_order_created', ...m });
  }
  redirect(`/s/${slug}/pesanan/${token}`);
}
