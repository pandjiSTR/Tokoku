import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, count, eq } from 'drizzle-orm';
import { asUser } from '@/db';
import { categories, products } from '@/db/schema';
import { getMyStore } from '@/lib/session';
import { Alert } from '@/components/Alert';
import { NewCategoryForm, RenameCategoryForm } from '@/components/CategoryForms';
import { SubmitButton } from '@/components/SubmitButton';
import { LinkPending } from '@/components/LinkPending';
import { createCategory, deleteCategory, renameCategory } from './actions';

export const metadata: Metadata = { title: 'Kategori' };

const okText: Record<string, string> = { dibuat: 'Kategori dibuat.', disimpan: 'Nama kategori diubah.', dihapus: 'Kategori dihapus. Produknya tetap ada tanpa kategori.' };

export default async function KategoriPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ ok?: string }>;
}) {
  const { slug } = await params;
  const { ok } = await searchParams;
  const { user, store } = await getMyStore(slug);
  const rows = await asUser(user.id, (tx) =>
    tx.select({ id: categories.id, name: categories.name, n: count(products.id) }).from(categories)
      .leftJoin(products, eq(products.categoryId, categories.id))
      .where(eq(categories.storeId, store.id)).groupBy(categories.id).orderBy(asc(categories.name)));

  return (
    <main className="container">
      <Link href={`/dashboard/${slug}/produk`} className="muted small">&larr; Produk<LinkPending /></Link>
      <h1>Kategori</h1>
      {ok && okText[ok] && <Alert kind="info">{okText[ok]}</Alert>}

      <NewCategoryForm action={createCategory.bind(null, slug)} />

      {rows.length === 0 ? (
        <section className="card empty"><h2>Belum ada kategori</h2><p className="muted">Kategori membantu pembeli menyaring produk di katalog.</p></section>
      ) : (
        <section className="stack" aria-label="Daftar kategori">
          {rows.map((c) => (
            <div key={c.id} className="card stack">
              <RenameCategoryForm id={c.id} count={c.n} name={c.name} action={renameCategory.bind(null, slug, c.id)} />
              <form action={deleteCategory.bind(null, slug, c.id)}><SubmitButton className="btn btn-ghost btn-sm" pendingText="Menghapus...">Hapus kategori</SubmitButton></form>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
