'use client';
import { ActionForm } from '@/components/ActionForm';
import { fieldState, type ActionState } from '@/lib/action-state';
import { SubmitButton } from '@/components/SubmitButton';

type CategoryAction = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function NewCategoryForm({ action }: { action: CategoryAction }) {
  return (
    <ActionForm action={action} className="card stack">{(state) => {
      const name = fieldState(state, 'name', 'kategori-baru');
      return (
        <>
          <div className="field">
            <label htmlFor="name">Kategori baru</label>
            <input id="name" name="name" placeholder="Biji kopi" required maxLength={60} defaultValue={state?.values?.name ?? ''} aria-invalid={name.invalid || undefined} aria-describedby={name.describedBy} />
            {name.message && <p className="error small" id={name.id}>{name.message}</p>}
          </div>
          <SubmitButton className="btn btn-block" pendingText="Menyimpan...">Tambah kategori</SubmitButton>
        </>
      );
    }}</ActionForm>
  );
}

export function RenameCategoryForm({ id, count, name: initialName, action }: {
  id: string; count: number; name: string; action: CategoryAction;
}) {
  return (
    <ActionForm action={action} className="row" style={{ alignItems: 'flex-end' }}>{(state) => {
      const name = fieldState(state, 'name', `kategori-${id}`);
      return (
        <>
          <div className="field grow">
            <label htmlFor={`n-${id}`}>{count} produk</label>
            <input id={`n-${id}`} name="name" defaultValue={state?.values?.name ?? initialName} required maxLength={60} aria-invalid={name.invalid || undefined} aria-describedby={name.describedBy} />
            {name.message && <p className="error small" id={name.id}>{name.message}</p>}
          </div>
          <SubmitButton className="btn btn-secondary btn-sm" pendingText="Menyimpan...">Simpan</SubmitButton>
        </>
      );
    }}</ActionForm>
  );
}
