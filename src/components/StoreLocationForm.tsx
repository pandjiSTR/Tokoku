'use client';
import { useActionState, useState } from 'react';
import type { ActionState } from '@/lib/action-state';
import { Alert } from './Alert';
import { LocationPicker, type Point } from './LocationPicker';
import { SubmitButton } from './SubmitButton';

export function StoreLocationForm({ initial, action }: {
  initial: Point | null;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
}) {
  const [state, formAction] = useActionState(action, null);
  const [point, setPoint] = useState<Point | null>(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  function gps() {
    setMsg(null);
    if (!navigator.geolocation) { setMsg('Peramban tidak mendukung lokasi. Geser pin secara manual.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setPoint({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocating(false); },
      () => { setMsg('Izin lokasi ditolak. Geser pin secara manual di peta.'); setLocating(false); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <form action={formAction} className="card stack">
      {state && <Alert kind={state.kind}>{state.text}</Alert>}
      <h2>Lokasi toko</h2>
      <p className="muted small">Koordinat ini privat: hanya dipakai server untuk menghitung jarak, dan tidak pernah ditampilkan ke pembeli.</p>
      <button type="button" className="btn btn-secondary" onClick={gps} disabled={locating}>
        {locating && <span className="spinner" aria-hidden="true" />}
        {locating ? 'Mencari lokasi...' : 'Gunakan lokasi saat ini'}
      </button>
      {msg && <p className="error small" role="alert">{msg}</p>}
      <LocationPicker value={point} onChange={setPoint} height={300} />
      {point && <><input type="hidden" name="lat" value={point.lat} /><input type="hidden" name="lng" value={point.lng} /></>}
      <p className="hint">{point ? `Titik terpilih: ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : 'Ketuk peta atau geser pin ke lokasi toko Anda.'}</p>
      <SubmitButton className="btn btn-block" pendingText="Menyimpan..." disabled={!point}>Simpan lokasi</SubmitButton>
    </form>
  );
}
