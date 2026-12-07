'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { rateGuard, TOO_MANY } from '@/lib/rate-limit';
import { errState, formValues, type ActionState } from '@/lib/action-state';

export async function login(prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData);
  if (!(await rateGuard('login', 10, 600)).ok) return errState(prev, TOO_MANY, undefined, values);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: values.email ?? '',
    password: values.password ?? '',
  });
  if (error) {
    return errState(prev, 'Email atau password salah.', {
      email: 'Periksa alamat email Anda.',
      password: 'Periksa password Anda.',
    }, values);
  }
  redirect('/dashboard');
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
