import { randomInt } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { orderItems, orders, paymentMethods, pickupSettings, products } from '@/db/schema';
import { quoteLocal } from '@/lib/local-delivery';
import { errCode, rowsOf, type PgTx } from '@/lib/pg';

export type { PgTx } from '@/lib/pg';

export { TOKEN_RE, hashToken, newOrderToken } from './order-token';

export type OrderErrorCode = 'empty' | 'unavailable' | 'out_of_stock' | 'region' | 'shipping' | 'payment' | 'busy';
export class OrderError extends Error {
  constructor(public code: OrderErrorCode, message: string) { super(message); }
}

export type CreateOrderInput = {
  storeId: string;
  items: { productId: string; qty: number }[];
  buyer: { name: string; whatsapp: string; email: string | null };
  /** local: alamat teks + titik pin. pickup: boleh kosong. */
  address?: { text?: string } | null;
  /** Metode pengiriman. Enum di database masih menyimpan 'courier' untuk pesanan lama. */
  shipping?: { method: 'local' | 'pickup'; lat?: number; lng?: number };
  paymentMethodId: string;
  tokenHash: string;
  pickCode?: () => number;
};

/**
 * Membuat pesanan. HARUS dipanggil di dalam transaksi dengan role app_buyer.
 * Harga, ongkir, dan total SELALU dihitung ulang dari database; stok dikurangi secara atomik.
 * Melempar OrderError jika gagal sehingga seluruh transaksi (termasuk stok) dibatalkan.
 */
export async function createOrder(tx: PgTx, input: CreateOrderInput) {
  const { storeId } = input;
  await tx.execute(sql`select set_config('app.order_token_hash', ${input.tokenHash}, true)`);
  await tx.execute(sql`select app_expire_stale_orders(${storeId}::uuid)`);

  const wanted = new Map<string, number>();
  for (const i of input.items) wanted.set(i.productId, (wanted.get(i.productId) ?? 0) + i.qty);
  if (wanted.size === 0 || wanted.size > 20) throw new OrderError('empty', 'Keranjang kosong.');

  const prods = await tx.select().from(products).where(and(eq(products.storeId, storeId), inArray(products.id, [...wanted.keys()])));
  if (prods.length !== wanted.size) throw new OrderError('unavailable', 'Ada produk yang tidak lagi tersedia. Periksa keranjang Anda.');

  const method = input.shipping?.method ?? 'local';
  const text = (input.address?.text ?? '').trim();
  type Ship = {
    price: number; snapshot: Record<string, unknown>;
    lat: number | null; lng: number | null; distanceKm: number | null;
  };
  let ship: Ship;

  if (method === 'local') {
    if (text.length < 8) throw new OrderError('region', 'Alamat lengkap wajib diisi untuk kurir toko.');
    const q = await quoteLocal(tx, storeId, input.shipping?.lat, input.shipping?.lng);
    if (!q.available) {
      const why = { invalid: 'Titik lokasi tidak valid. Geser pin ke lokasi Anda.', disabled: 'Kurir toko tidak tersedia.', no_location: 'Toko belum mengatur lokasinya.', out_of_radius: 'Lokasi Anda di luar jangkauan kurir toko.' }[q.reason];
      throw new OrderError('shipping', why);
    }
    ship = {
      price: q.price, snapshot: { method, distanceKm: q.distanceKm, tierUpToKm: q.tierUpToKm, price: q.price },
      lat: Math.round((input.shipping!.lat as number) * 1e5) / 1e5, lng: Math.round((input.shipping!.lng as number) * 1e5) / 1e5, distanceKm: q.distanceKm,
    };
  } else {
    const [pk] = await tx.select().from(pickupSettings).where(eq(pickupSettings.storeId, storeId)).limit(1);
    if (!pk?.enabled) throw new OrderError('shipping', 'Pengambilan di toko tidak tersedia.');
    ship = { price: 0, snapshot: { method, price: 0, instructions: pk.instructions }, lat: null, lng: null, distanceKm: null };
  }

  const [pm] = await tx.select().from(paymentMethods)
    .where(and(eq(paymentMethods.storeId, storeId), eq(paymentMethods.id, input.paymentMethodId), eq(paymentMethods.active, true))).limit(1);
  if (!pm) throw new OrderError('payment', 'Metode pembayaran tidak tersedia.');

  // Reservasi stok atomik (fungsi SECURITY DEFINER; pembeli tidak bisa mengubah stok langsung)
  let subtotal = 0;
  for (const p of prods) {
    const qty = wanted.get(p.id)!;
    const res = await tx.execute(sql`select app_reserve_stock(${storeId}::uuid, ${p.id}::uuid, ${qty}::int) as ok`);
    if (!rowsOf<{ ok: boolean }>(res)[0]?.ok) throw new OrderError('out_of_stock', `Stok "${p.name}" tidak mencukupi.`);
    subtotal += p.price * qty;
  }

  const numRes = await tx.execute(sql`select app_next_order_number(${storeId}::uuid) as n`);
  const orderNumber = rowsOf<{ n: string }>(numRes)[0].n;

  const pick = input.pickCode ?? (() => randomInt(1, 1000));
  const tried = new Set<number>();
  let created: { id: string; uniqueCode: number } | null = null;
  for (let attempt = 0; attempt < 40 && !created; attempt++) {
    const code = pick();
    if (tried.has(code)) continue;
    tried.add(code);
    try {
      const [row] = await tx.transaction((sp) => sp.insert(orders).values({
        storeId, orderNumber, tokenHash: input.tokenHash,
        buyerName: input.buyer.name, buyerWhatsapp: input.buyer.whatsapp, buyerEmail: input.buyer.email,
        shippingMethod: method, buyerLat: ship.lat, buyerLng: ship.lng, distanceKm: ship.distanceKm === null ? null : String(ship.distanceKm),
        provinceCode: null, cityCode: null, districtCode: null,
        provinceName: null, cityName: null, districtName: null,
        address: method === 'pickup' ? null : text,
        subtotal, shippingFee: ship.price, uniqueCode: code, total: subtotal + ship.price + code,
        shippingSnapshot: ship.snapshot,
        paymentMethodId: pm.id,
        paymentSnapshot: { type: pm.type, bankName: pm.bankName, accountNumber: pm.accountNumber, accountName: pm.accountName, qrisPath: pm.qrisPath },
      }).returning({ id: orders.id }));
      created = { id: row.id, uniqueCode: code };
    } catch (e) {
      if (errCode(e) !== '23505') throw e; // 23505 = nominal sudah dipakai pesanan aktif lain: coba kode lain
    }
  }
  if (!created) throw new OrderError('busy', 'Toko sedang ramai. Coba lagi sebentar.');

  await tx.insert(orderItems).values(prods.map((p) => ({
    storeId, orderId: created!.id, productId: p.id, name: p.name, price: p.price, qty: wanted.get(p.id)!, weightGram: p.weightGram,
  })));

  return { orderId: created.id, orderNumber, subtotal, shippingFee: ship.price, uniqueCode: created.uniqueCode, total: subtotal + ship.price + created.uniqueCode };
}
