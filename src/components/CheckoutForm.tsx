'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatRupiah } from '@/lib/format';
import { fieldState, type ActionState } from '@/lib/action-state';
import { ActionForm } from './ActionForm';
import { LocationPicker, type Point } from './LocationPicker';
import { SubmitButton } from './SubmitButton';

type PayMethod = { id: string; label: string; detail: string };
type Method = 'local' | 'pickup';
type Quote = { available: boolean; price?: number; distanceKm?: number; reason?: string } | null;

const LOCAL_WHY: Record<string, string> = {
  out_of_radius: 'Lokasi Anda di luar jangkauan kurir toko.',
  no_location: 'Toko belum mengatur lokasinya.',
  disabled: 'Kurir toko tidak tersedia.',
  invalid: 'Titik lokasi tidak valid. Geser pin ke lokasi Anda.',
};

export function CheckoutForm(props: {
  slug: string;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  methods: PayMethod[];
  subtotal: number;
  waHref: string | null;
  shipping: { local: boolean; maxRadiusKm: number; pickup: boolean; pickupInstructions: string | null; storeAddress: string | null };
}) {
  const available = (['local', 'pickup'] as Method[]).filter((m) => props.shipping[m]);
  const [method, setMethod] = useState<Method>(available[0] ?? 'pickup');
  const [point, setPoint] = useState<Point | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [quote, setQuote] = useState<Quote>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pay, setPay] = useState(props.methods[0]?.id ?? '');

  function switchMethod(m: Method) {
    setMethod(m);
    setQuote(null);
    setQuoteError(null);
    if (m === 'local' && point) setPoint({ ...point });
  }

  // Ongkir kurir toko dihitung server dari titik pin (koordinat toko tidak pernah dikirim ke browser).
  useEffect(() => {
    if (method !== 'local' || !point) return;
    let stale = false;
    const t = setTimeout(async () => {
      setQuote(null);
      setQuoteError(null);
      setBusy(true);
      try {
        const r = await fetch(`/api/shipping?store=${props.slug}&method=local&lat=${point.lat.toFixed(6)}&lng=${point.lng.toFixed(6)}`);
        const q = r.ok ? await r.json() : { available: false, reason: 'invalid' };
        if (!stale) setQuote(q);
      } catch {
        if (!stale) {
          setQuote({ available: false, reason: 'invalid' });
          setQuoteError('Gagal menghitung ongkir. Geser pin atau coba lagi nanti.');
        }
      } finally {
        if (!stale) setBusy(false);
      }
    }, 350);
    return () => { stale = true; clearTimeout(t); };
  }, [method, point, props.slug]);

  function useMyLocation() {
    setGeoMsg(null);
    if (!navigator.geolocation) { setGeoMsg('Peramban tidak mendukung lokasi. Geser pin secara manual.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setPoint({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocating(false); },
      () => { setGeoMsg('Izin lokasi ditolak. Geser pin secara manual di peta.'); setLocating(false); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const fee = method === 'pickup' ? 0 : quote?.available ? quote.price ?? 0 : null;
  const canSubmit = !!pay && !busy && (method === 'pickup' || (quote?.available && !!point));
  const missingHint = !pay
    ? 'Pilih metode pembayaran.'
    : busy
      ? 'Menunggu perhitungan ongkir.'
      : method === 'local' && !point
        ? 'Tentukan titik lokasi di peta.'
        : method === 'local' && !quote?.available
          ? 'Ongkir belum tersedia. Geser pin atau hubungi toko.'
          : '';
  const label: Record<Method, string> = { local: 'Kurir toko', pickup: 'Ambil di toko' };

  if (available.length === 0) {
    return (
      <section className="card empty">
        <h2>Pengiriman belum tersedia</h2>
        <p className="muted">Toko ini belum mengaktifkan kurir toko maupun pengambilan di toko.</p>
        {props.waHref && <a href={props.waHref} target="_blank" rel="noopener noreferrer" className="btn">Hubungi via WhatsApp</a>}
        <Link href={`/s/${props.slug}/katalog`} className="btn btn-secondary">Kembali ke katalog</Link>
      </section>
    );
  }

  return (
    <ActionForm action={props.action} className="stack">{(state) => {
      const f = (name: string) => fieldState(state, name, 'checkout');
      const err = (name: string) => {
        const x = f(name);
        return x.message ? <p className="error small" id={x.id}>{x.message}</p> : null;
      };
      return (
        <>
          <section className="card stack">
            <h2>Data pembeli</h2>
            <div className="field">
              <label htmlFor="name">Nama</label>
              <input id="name" name="name" autoComplete="name" required maxLength={80} defaultValue={state?.values?.name ?? ''} aria-invalid={f('name').invalid || undefined} aria-describedby={f('name').describedBy} />
              {err('name')}
            </div>
            <div className="field">
              <label htmlFor="whatsapp">Nomor WhatsApp</label>
              <input id="whatsapp" name="whatsapp" inputMode="tel" autoComplete="tel" placeholder="081234567890" required defaultValue={state?.values?.whatsapp ?? ''} aria-invalid={f('whatsapp').invalid || undefined} aria-describedby={f('whatsapp').describedBy} />
              {err('whatsapp')}
            </div>
            <div className="field">
              <label htmlFor="email">Email (opsional)</label>
              <input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.values?.email ?? ''} aria-invalid={f('email').invalid || undefined} aria-describedby={f('email').describedBy} />
              {err('email')}
            </div>
          </section>

          <section className="card stack">
            <h2>Metode pengiriman</h2>
            <div className="method-tabs" role="radiogroup" aria-label="Metode pengiriman">
              {available.map((m) => (
                <label key={m} className={`btn btn-sm ${method === m ? '' : 'btn-secondary'}`}>
                  <input type="radio" name="shippingMethod" value={m} checked={method === m} onChange={() => switchMethod(m)} className="sr-only" />
                  {label[m]}
                </label>
              ))}
            </div>
            {method === 'local' && point && (<><input type="hidden" name="lat" value={point.lat} /><input type="hidden" name="lng" value={point.lng} /></>)}
          </section>

          {method === 'local' && (
            <section className="card stack">
              <h2>Lokasi pengantaran</h2>
              <p className="muted small">Geser pin ke lokasi rumah Anda. Kurir toko melayani maksimal {props.shipping.maxRadiusKm} km dari toko.</p>
              <button type="button" className="btn btn-secondary" onClick={useMyLocation} disabled={locating}>
                {locating && <span className="spinner" aria-hidden="true" />}
                {locating ? 'Mencari lokasi...' : 'Gunakan lokasi saya'}
              </button>
              {geoMsg && <p className="error small" role="alert">{geoMsg}</p>}
              <LocationPicker value={point} onChange={setPoint} height={280} />
              <div className="field">
                <label htmlFor="address">Alamat lengkap</label>
                <textarea id="address" name="address" rows={3} required minLength={8} maxLength={300} placeholder="Jalan, nomor rumah, RT/RW, patokan" defaultValue={state?.values?.address ?? ''} aria-invalid={f('address').invalid || undefined} aria-describedby={f('address').describedBy} />
                {err('address')}
              </div>
            </section>
          )}

          {method === 'pickup' && (
            <section className="card stack">
              <div className="row"><h2>Ambil di toko</h2><span className="badge">Gratis ongkir</span></div>
              <p className="muted">{props.shipping.pickupInstructions || 'Pesanan dapat diambil di toko setelah pembayaran diverifikasi.'}</p>
              <p className="muted small">{props.shipping.storeAddress || 'Alamat toko belum diisi.'}</p>
            </section>
          )}

          {method === 'local' && (
            <section className="card stack" aria-live="polite">
              <h2>Ongkir kurir toko</h2>
              {!point && <p className="muted">Tentukan lokasi pengantaran di peta untuk melihat ongkir.</p>}
              {point && quote === null && (
                <p className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="spinner" aria-hidden="true" />Menghitung ongkir...
                </p>
              )}
              {quoteError && <p className="error" role="alert">{quoteError}</p>}
              {quote?.available && (
                <div className="row">
                  <span>Kurir toko &middot; {(quote.distanceKm ?? 0).toFixed(1)} km</span>
                  <strong>{formatRupiah(quote.price ?? 0)}</strong>
                </div>
              )}
              {quote && !quote.available && !quoteError && (
                <div className="stack">
                  <p className="error">{LOCAL_WHY[quote.reason ?? 'invalid']}</p>
                  {props.waHref && <a href={props.waHref} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">Tanya pengiriman via WhatsApp</a>}
                </div>
              )}
            </section>
          )}

          <section className="card stack">
            <h2>Pembayaran</h2>
            {props.methods.map((m) => (
              <label key={m.id} className={`option ${pay === m.id ? 'selected' : ''}`}>
                <input type="radio" name="paymentMethodId" value={m.id} checked={pay === m.id} onChange={() => setPay(m.id)} aria-describedby={f('paymentMethodId').describedBy} />
                <span className="grow"><strong>{m.label}</strong><span className="muted small" style={{ display: 'block' }}>{m.detail}</span></span>
              </label>
            ))}
            {err('paymentMethodId')}
          </section>

          <section className="card stack">
            <div className="row"><span className="muted">Subtotal</span><span>{formatRupiah(props.subtotal)}</span></div>
            <div className="row"><span className="muted">Ongkir</span><span>{fee === null ? '-' : fee === 0 ? 'Gratis' : formatRupiah(fee)}</span></div>
            {fee !== null && (
              <div className="row"><span className="muted">Estimasi total (belum termasuk kode unik)</span><strong>{formatRupiah(props.subtotal + fee)}</strong></div>
            )}
            <p className="hint">Kode unik 3 digit ditambahkan ke total setelah pesanan dibuat, untuk memudahkan pencocokan transfer.</p>
            {!canSubmit && <p className="hint" role="status">{missingHint || 'Lengkapi isian yang diperlukan.'}</p>}
            <fieldset disabled={!canSubmit} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
              <SubmitButton className="btn btn-block" pendingText="Membuat pesanan...">Buat pesanan</SubmitButton>
            </fieldset>
          </section>
        </>
      );
    }}</ActionForm>
  );
}
