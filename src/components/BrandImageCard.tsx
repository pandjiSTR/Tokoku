'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/Alert';
import { SubmitButton } from '@/components/SubmitButton';
import type { ActionState } from '@/lib/action-state';

type Props = {
  title: string;
  inputId: string;
  label: string;
  hint: string;
  imageSrc: string | null;
  previewClassName: string;
  alt: string;
  uploadLabel: string;
  removeLabel: string;
  uploadAction: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  removeAction: (prev: ActionState, fd: FormData) => Promise<ActionState>;
};

export function BrandImageCard(props: Props) {
  const [uploadState, uploadFormAction] = useActionState(props.uploadAction, null);
  const [removeState, removeFormAction] = useActionState(props.removeAction, null);
  const [notice, setNotice] = useState<ActionState>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!uploadState) return;
    setNotice(uploadState);
    if (uploadState.kind === 'info') formRef.current?.reset();
  }, [uploadState]);

  useEffect(() => {
    if (removeState) setNotice(removeState);
  }, [removeState]);

  return (
    <div className="card stack">
      <form ref={formRef} action={uploadFormAction} className="stack">
        <h2>{props.title}</h2>
        {notice && <Alert kind={notice.kind}>{notice.text}</Alert>}
        {props.imageSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={props.imageSrc} alt={props.alt} className={props.previewClassName} />
        )}
        <div className="field">
          <label htmlFor={props.inputId}>{props.label}</label>
          <input id={props.inputId} name="file" type="file" accept="image/jpeg,image/png,image/webp" required />
          <p className="hint">{props.hint}</p>
        </div>
        <SubmitButton className="btn btn-secondary btn-block" pendingText="Mengunggah...">{props.uploadLabel}</SubmitButton>
      </form>
      {props.imageSrc && (
        <form action={removeFormAction}>
          <SubmitButton className="btn btn-ghost btn-block" pendingText="Menghapus...">{props.removeLabel}</SubmitButton>
        </form>
      )}
    </div>
  );
}
