'use client';
import { useActionState, useEffect, useRef } from 'react';
import { Alert } from '@/components/Alert';
import type { ActionState } from '@/lib/action-state';

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  className?: string;
  style?: React.CSSProperties;
  resetOnSuccess?: boolean;
  quietSuccess?: boolean;
  children: React.ReactNode | ((state: ActionState | null) => React.ReactNode);
};

export function ActionForm({ action, className, style, resetOnSuccess = false, quietSuccess = false, children }: Props) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resetOnSuccess && state?.kind === 'info') ref.current?.reset();
  }, [resetOnSuccess, state]);

  // Ringkasan error menerima fokus agar pembaca layar langsung mengumumkan masalahnya.
  useEffect(() => {
    if (state?.kind === 'error') alertRef.current?.focus();
  }, [state?.seq, state?.kind]);

  const showAlert = state && !(quietSuccess && state.kind === 'info');

  return (
    <form ref={ref} action={formAction} className={className} style={style}>
      {showAlert && (
        <div ref={alertRef} tabIndex={-1} className="action-alert">
          <Alert kind={state.kind}>{state.text}</Alert>
        </div>
      )}
      {quietSuccess && state?.kind === 'info' && (
        <span className="sr-only" role="status" aria-live="polite">{state.text}</span>
      )}
      {typeof children === 'function' ? children(state) : children}
    </form>
  );
}
