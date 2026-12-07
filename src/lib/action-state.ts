export type ActionState = {
  kind: 'info' | 'error';
  text: string;
  seq: number;
  /** Pesan per kolom untuk aria-invalid/aria-describedby. */
  fields?: Record<string, string>;
  /** Nilai yang dikirim pengguna; React 19 mereset form setelah action, jadi dipakai sebagai defaultValue. */
  values?: Record<string, string>;
} | null;

export const okState = (prev: ActionState, text: string, fields?: Record<string, string>, values?: Record<string, string>): ActionState => ({
  kind: 'info',
  text,
  seq: (prev?.seq ?? 0) + 1,
  ...(fields ? { fields } : {}),
  ...(values ? { values } : {}),
});

export const errState = (prev: ActionState, text: string, fields?: Record<string, string>, values?: Record<string, string>): ActionState => ({
  kind: 'error',
  text,
  seq: (prev?.seq ?? 0) + 1,
  ...(fields ? { fields } : {}),
  ...(values ? { values } : {}),
});

/** Ambil semua nilai teks dari FormData supaya bisa dikembalikan saat error. */
export function formValues(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of fd.entries()) if (typeof value === 'string') out[key] = value;
  return out;
}

/** Props ARIA + pesan untuk satu kolom. `prefix` unik per form agar id tidak tabrakan. */
export function fieldState(state: ActionState, name: string, prefix: string) {
  const message = state?.fields?.[name];
  const id = `${prefix}-${name}-error`;
  return {
    invalid: Boolean(message),
    describedBy: message ? id : undefined,
    message,
    id,
  };
}

/** Ringkas issue Zod menjadi pesan kolom berbahasa Indonesia. */
export function zodFields(issues: { path: PropertyKey[]; message?: string }[], labels: Record<string, string> = {}) {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? '');
    if (!key || out[key]) continue;
    out[key] = labels[key] ?? issue.message ?? 'Periksa isian ini.';
  }
  return out;
}
