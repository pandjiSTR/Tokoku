'use client';
import Link from 'next/link';
import type { ProductInput } from '@/lib/product-form';
import { ActionForm } from './ActionForm';
import { fieldState, type ActionState } from '@/lib/action-state';
import { SubmitButton } from './SubmitButton';

type Cat = { id: string; name: string };

export function ProductForm({ action, categories, defaults, submitLabel, cancelHref }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  categories: Cat[];
  defaults?: Partial<ProductInput>;
  submitLabel: string;
  cancelHref: string;
}) {
  const d = defaults ?? {};
  return (
    <ActionForm action={action} className="card stack">{(state) => {
      const f = (name: string) => fieldState(state, name, 'product');
      const err = (name: string) => {
        const x = f(name);
        return x.message ? <p className="error small" id={x.id}>{x.message}</p> : null;
      };
      const props = (name: string) => ({ 'aria-invalid': f(name).invalid || undefined, 'aria-describedby': f(name).describedBy });
      return (
        <>
          <div className="field">
            <label htmlFor="name">Nama produk</label>
            <input id="name" name="name" defaultValue={state?.values?.name ?? d.name ?? ''} required maxLength={120} {...props('name')} />
            {err('name')}
          </div>
          <div className="field">
            <label htmlFor="categoryId">Kategori</label>
            <select id="categoryId" name="categoryId" defaultValue={state?.values?.categoryId ?? d.categoryId ?? ''} {...props('categoryId')}>
              <option value="">Tanpa kategori</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {err('categoryId')}
          </div>
          <div className="field">
            <label htmlFor="description">Deskripsi</label>
            <textarea id="description" name="description" rows={4} maxLength={2000} defaultValue={state?.values?.description ?? d.description ?? ''} {...props('description')} />
            {err('description')}
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="price">Harga (Rp)</label>
              <input id="price" name="price" inputMode="numeric" placeholder="85000" defaultValue={state?.values?.price ?? d.price ?? ''} required {...props('price')} />
              {err('price')}
            </div>
            <div className="field">
              <label htmlFor="comparePrice">Harga coret (opsional)</label>
              <input id="comparePrice" name="comparePrice" inputMode="numeric" placeholder="105000" defaultValue={state?.values?.comparePrice ?? d.comparePrice ?? ''} {...props('comparePrice')} />
              {err('comparePrice')}
            </div>
            <div className="field">
              <label htmlFor="stock">Stok</label>
              <input id="stock" name="stock" inputMode="numeric" defaultValue={state?.values?.stock ?? d.stock ?? 0} required {...props('stock')} />
              {err('stock')}
            </div>
            <div className="field">
              <label htmlFor="weightGram">Berat (gram)</label>
              <input id="weightGram" name="weightGram" inputMode="numeric" placeholder="250" defaultValue={state?.values?.weightGram ?? d.weightGram ?? ''} {...props('weightGram')} />
              {err('weightGram')}
            </div>
          </div>
          <div className="field">
            <label htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={state?.values?.status ?? d.status ?? 'draft'} {...props('status')}>
              <option value="draft">Draf (belum tampil di toko)</option>
              <option value="active">Aktif (tampil di toko)</option>
              <option value="archived">Arsip (disembunyikan)</option>
            </select>
            {err('status')}
          </div>
          <label className="check-row">
            <input type="checkbox" name="featured" defaultChecked={state?.values?.featured === 'on' || (state?.values?.featured === undefined && (d.featured ?? false))} />
            <span>Tampilkan sebagai produk unggulan di beranda</span>
          </label>
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">{submitLabel}</SubmitButton>
          <Link href={cancelHref} className="btn btn-ghost btn-block">Batal</Link>
        </>
      );
    }}</ActionForm>
  );
}
