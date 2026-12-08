import { TOKEN_RE } from '@/lib/order-token';

/** Cookie riwayat pesanan per toko. Token mentah hanya disimpan di cookie httpOnly pembeli. */
export const orderHistoryCookieName = (slug: string) => `orders_${slug}`;
export const MAX_ORDER_HISTORY = 10;
export const ORDER_HISTORY_MAX_AGE = 30 * 24 * 3600;

/** Membaca cookie dengan aman: hanya token valid, unik, urut terbaru lebih dulu. */
export function parseOrderHistory(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: string[] = [];
    for (const v of data) {
      if (typeof v !== 'string' || !TOKEN_RE.test(v) || out.includes(v)) continue;
      out.push(v);
      if (out.length >= MAX_ORDER_HISTORY) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** Menambah token ke riwayat (terbaru di depan) dan membatasi jumlahnya. */
export function addOrderToken(tokens: string[], token: string): string[] {
  if (!TOKEN_RE.test(token)) return tokens.slice(0, MAX_ORDER_HISTORY);
  return [token, ...tokens.filter((t) => t !== token)].slice(0, MAX_ORDER_HISTORY);
}
