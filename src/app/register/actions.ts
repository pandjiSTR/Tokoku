'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/db';
import { users } from '@/db/schema';
import { createClient } from '@/lib/supabase/server';
import { rateGuard, TOO_MANY } from '@/lib/rate-limit';
import { errState, formValues, zodFields, type ActionState } from '@/lib/action-state';

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(72),
});

const FIELD_LABEL: Record<string, string> = {
  name: 'Nama minimal 2 karakter.',
  email: 'Format email tidak valid.',
  password: 'Password minimal 8 karakter.',
};

export async function register(prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData);
  if (!(await rateGuard('register', 5, 3600)).ok) return errState(prev, TOO_MANY, undefined, values);
  const parsed = schema.safeParse(values);
  if (!parsed.success) return errState(prev, 'Data tidak valid. Password minimal 8 karakter.', zodFields(parsed.error.issues, FIELD_LABEL), values);

  const { name, email, password } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
  if (error || !data.user) {
    return errState(prev, 'Pendaftaran gagal. Coba email lain.', { email: 'Email ini mungkin sudah terdaftar.' }, values);
  }

  await db.insert(users).values({ id: data.user.id, email, name }).onConflictDoNothing();

  if (!data.session) redirect('/login?info=Cek+email+untuk+konfirmasi+akun.');
  redirect('/dashboard');
}
