'use client';
import { ActionForm } from '@/components/ActionForm';
import { fieldState, type ActionState } from '@/lib/action-state';
import { SubmitButton } from '@/components/SubmitButton';

type AuthAction = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function LoginForm({ action }: { action: AuthAction }) {
  return (
    <ActionForm action={action} className="card stack">{(state) => {
      const email = fieldState(state, 'email', 'login');
      const password = fieldState(state, 'password', 'login');
      return (
        <>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email ?? ''} aria-invalid={email.invalid || undefined} aria-describedby={email.describedBy} />
            {email.message && <p className="error small" id={email.id}>{email.message}</p>}
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required defaultValue={state?.values?.password ?? ''} aria-invalid={password.invalid || undefined} aria-describedby={password.describedBy} />
            {password.message && <p className="error small" id={password.id}>{password.message}</p>}
          </div>
          <SubmitButton pendingText="Memeriksa..." className="btn btn-block">Masuk</SubmitButton>
        </>
      );
    }}</ActionForm>
  );
}

export function RegisterForm({ action }: { action: AuthAction }) {
  return (
    <ActionForm action={action} className="card stack">{(state) => {
      const name = fieldState(state, 'name', 'register');
      const email = fieldState(state, 'email', 'register');
      const password = fieldState(state, 'password', 'register');
      return (
        <>
          <div className="field">
            <label htmlFor="name">Nama</label>
            <input id="name" name="name" autoComplete="name" required defaultValue={state?.values?.name ?? ''} aria-invalid={name.invalid || undefined} aria-describedby={name.describedBy} />
            {name.message && <p className="error small" id={name.id}>{name.message}</p>}
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email ?? ''} aria-invalid={email.invalid || undefined} aria-describedby={email.describedBy} />
            {email.message && <p className="error small" id={email.id}>{email.message}</p>}
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required defaultValue={state?.values?.password ?? ''} aria-invalid={password.invalid || undefined} aria-describedby={password.describedBy} />
            <p className="hint">Minimal 8 karakter.</p>
            {password.message && <p className="error small" id={password.id}>{password.message}</p>}
          </div>
          <SubmitButton pendingText="Mendaftar..." className="btn btn-block">Daftar</SubmitButton>
        </>
      );
    }}</ActionForm>
  );
}
