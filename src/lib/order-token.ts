import { createHash, randomBytes } from 'node:crypto';

/** Token pesanan: 32 byte base64url = 43 karakter, tidak pernah disimpan mentah di database. */
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export function newOrderToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

/** Menerima token mentah atau URL lengkap /s/<slug>/pesanan/<token>. */
export function extractOrderToken(raw: string): string | null {
  const v = raw.trim();
  if (TOKEN_RE.test(v)) return v;
  const m = v.match(/\/pesanan\/([A-Za-z0-9_-]{43})(?:[/?#]|$)/);
  return m ? m[1] : null;
}
