import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { asBuyer } from '@/db';
import { stores } from '@/db/schema';
import { quoteLocal } from '@/lib/local-delivery';
import { rateGuard } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Pratinjau ongkir kurir toko untuk formulir checkout. Total tetap dihitung ulang di server saat pesanan dibuat.
 * Browser hanya menerima harga dan jarak: koordinat toko tidak pernah keluar dari server.
 */
export async function GET(req: Request) {
  if (!(await rateGuard('api-shipping', 120, 60)).ok) return NextResponse.json({ error: 'terlalu banyak permintaan' }, { status: 429 });
  const u = new URL(req.url);
  const slug = u.searchParams.get('store') ?? '';
  if (u.searchParams.get('method') !== 'local') return NextResponse.json({ error: 'metode tidak didukung' }, { status: 400 });
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return NextResponse.json({ error: 'parameter tidak valid' }, { status: 400 });

  const lat = Number(u.searchParams.get('lat'));
  const lng = Number(u.searchParams.get('lng'));
  const q = await asBuyer(null, async (tx) => {
    const [store] = await tx.select({ id: stores.id }).from(stores).where(eq(stores.slug, slug)).limit(1);
    return store ? quoteLocal(tx, store.id, lat, lng) : ({ available: false, reason: 'disabled' } as const);
  });
  return NextResponse.json(q.available ? { available: true, price: q.price, distanceKm: q.distanceKm } : { available: false, reason: q.reason });
}
