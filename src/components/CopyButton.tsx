'use client';
import { useState } from 'react';

export function CopyButton({ value, label = 'Salin' }: { value: string; label?: string }) {
  const [copying, setCopying] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const text = copying ? 'Menyalin...' : done ? 'Tersalin' : failed ? 'Gagal menyalin' : label;
  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        disabled={copying}
        onClick={async () => {
          setCopying(true);
          setFailed(false);
          try {
            await navigator.clipboard.writeText(value);
            setDone(true);
            setTimeout(() => setDone(false), 2000);
          } catch {
            setFailed(true);
            setTimeout(() => setFailed(false), 2000);
          } finally {
            setCopying(false);
          }
        }}
      >
        {text}
      </button>
      <span className="sr-only" aria-live="polite">{copying || done || failed ? text : ''}</span>
    </>
  );
}
