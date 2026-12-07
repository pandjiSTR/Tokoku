'use client';
import { ActionForm } from '@/components/ActionForm';
import { fieldState, type ActionState } from '@/lib/action-state';
import { SubmitButton } from '@/components/SubmitButton';

export function CreateStoreForm({ action }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState> }) {
  return (
    <ActionForm action={action} className="stack">{(state) => {
      const name = fieldState(state, 'name', 'create-store');
      const slug = fieldState(state, 'slug', 'create-store');
      return (
        <>
          <div className="field">
            <label htmlFor="name">Nama toko</label>
            <input id="name" name="name" autoComplete="off" required defaultValue={state?.values?.name ?? ''} aria-invalid={name.invalid || undefined} aria-describedby={name.describedBy} />
            {name.message && <p className="error small" id={name.id}>{name.message}</p>}
          </div>
          <div className="field">
            <label htmlFor="slug">Alamat toko (slug)</label>
            <input id="slug" name="slug" placeholder="kopi-senja" pattern="[a-z0-9][a-z0-9\-]{1,28}[a-z0-9]" autoCapitalize="none" autoComplete="off" required defaultValue={state?.values?.slug ?? ''} aria-invalid={slug.invalid || undefined} aria-describedby={slug.describedBy} />
            <p className="hint">3-30 karakter: huruf kecil, angka, dan tanda hubung.</p>
            {slug.message && <p className="error small" id={slug.id}>{slug.message}</p>}
          </div>
          <SubmitButton className="btn btn-block" pendingText="Membuat toko...">Buat toko</SubmitButton>
        </>
      );
    }}</ActionForm>
  );
}
