'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, asUser } from '@/db';
import { auditLogs, stores, storeMembers, storeSettings, users } from '@/db/schema';
import { getUser } from '@/lib/session';
import { isValidSlug } from '@/lib/slug';
import { errState, formValues, zodFields, type ActionState } from '@/lib/action-state';

const schema = z.object({ name: z.string().trim().min(2).max(80), slug: z.string().trim().toLowerCase() });

export async function createStore(prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData);
  const user = await getUser();
  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    return errState(prev, 'Periksa nama dan alamat toko.', zodFields(parsed.error.issues, {
      name: 'Nama toko 2-80 karakter.',
      slug: 'Slug wajib diisi.',
    }), values);
  }
  if (!isValidSlug(parsed.data.slug)) {
    return errState(prev, 'Slug 3-30 karakter: huruf kecil, angka, tanda hubung (tidak boleh kata yang dicadangkan).', {
      slug: 'Alamat toko tidak valid.',
    }, values);
  }
  const { name, slug } = parsed.data;

  // Tugas sistem (idempoten): pastikan baris profil pengguna ada.
  await db.insert(users).values({
    id: user.id, email: user.email!, name: String(user.user_metadata?.name ?? user.email),
  }).onConflictDoNothing();

  let ok = true;
  try {
    await asUser(user.id, async (tx) => {
      const [store] = await tx.insert(stores).values({ name, slug }).returning({ id: stores.id });
      await tx.insert(storeMembers).values({ storeId: store.id, userId: user.id, role: 'owner' });
      await tx.insert(storeSettings).values({ storeId: store.id });
      await tx.insert(auditLogs).values({ storeId: store.id, userId: user.id, action: 'store.create', meta: { slug } });
    });
  } catch {
    ok = false;
  }
  if (!ok) return errState(prev, 'Slug sudah dipakai toko lain.', { slug: 'Coba alamat toko lain.' }, values);
  redirect(`/dashboard/${slug}/mulai`);
}
