import { describe, expect, it } from 'vitest';
import { addOrderToken, MAX_ORDER_HISTORY, orderHistoryCookieName, parseOrderHistory } from '@/lib/order-history';
import { extractOrderToken, hashToken, newOrderToken, TOKEN_RE } from '@/lib/order-token';

const token = (ch: string) => ch.repeat(43);

describe('token pesanan', () => {
  it('membuat token 43 karakter dan hash SHA-256', () => {
    const { token: t, hash } = newOrderToken();
    expect(TOKEN_RE.test(t)).toBe(true);
    expect(hash).toBe(hashToken(t));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it('menerima token mentah atau tautan pesanan', () => {
    const t = token('a');
    expect(extractOrderToken(`  ${t}  `)).toBe(t);
    expect(extractOrderToken(`https://toko.id/s/kopi/pesanan/${t}?x=1`)).toBe(t);
    expect(extractOrderToken('/s/kopi/pesanan/salah')).toBeNull();
    expect(extractOrderToken('')).toBeNull();
  });
});

describe('cookie riwayat pesanan', () => {
  it('nama cookie mengikuti slug toko', () => {
    expect(orderHistoryCookieName('kopi-senja')).toBe('orders_kopi-senja');
  });
  it('membuang data cookie yang tidak valid', () => {
    expect(parseOrderHistory(undefined)).toEqual([]);
    expect(parseOrderHistory('bukan json')).toEqual([]);
    expect(parseOrderHistory('{}')).toEqual([]);
    expect(parseOrderHistory(JSON.stringify([token('a'), 1, token('!')]))).toEqual([token('a')]);
  });
  it('menghapus duplikat dan membatasi jumlah', () => {
    const raw = JSON.stringify([token('a'), token('a'), token('b')]);
    expect(parseOrderHistory(raw)).toEqual([token('a'), token('b')]);
    const many = Array.from({ length: 15 }, (_, i) => token(String.fromCharCode(97 + i)));
    expect(parseOrderHistory(JSON.stringify(many))).toHaveLength(MAX_ORDER_HISTORY);
  });
  it('menaruh token baru di depan dan menjaga batas', () => {
    const first = token('a');
    const second = token('b');
    expect(addOrderToken([first], second)).toEqual([second, first]);
    expect(addOrderToken([first], first)).toEqual([first]);
    const many = Array.from({ length: 12 }, (_, i) => token(String.fromCharCode(97 + i)));
    expect(addOrderToken(many, token('z'))).toHaveLength(MAX_ORDER_HISTORY);
    expect(addOrderToken(many, token('z'))[0]).toBe(token('z'));
    expect(addOrderToken(many, 'buruk')).toEqual(many.slice(0, MAX_ORDER_HISTORY));
  });
});
