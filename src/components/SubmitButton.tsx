'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

type SubmitButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  children: ReactNode;
  pendingText?: string;
};

export function SubmitButton({ children, pendingText = 'Memproses...', className = 'btn', disabled, ...rest }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  // Menjaga gaya dasar tombol tetap ada meskipun pemanggil hanya memberi kelas utilitas (mis. "grow").
  const classes = className.split(/\s+/).includes('btn') ? className : `btn ${className}`.trim();
  return (
    <button type="submit" disabled={pending || disabled} className={classes} {...rest}>
      {pending && <span className="spinner" aria-hidden="true" />}
      {pending ? pendingText : children}
    </button>
  );
}
