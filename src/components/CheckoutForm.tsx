'use client';
import { useEffect, useState } from 'react';
import { formatRupiah } from '@/lib/format';
import { fieldState, type ActionState } from '@/lib/action-state';
import { ActionForm } from './ActionForm';
import { LocationPicker, type Point } from './LocationPicker';
import { SubmitButton } from './SubmitButton';

type Opt = { code: string; name: string };
type PayMethod = { id: string; label: string; detail: string };
type Method = 'courier' | 'local' | 'pickup';
type Quote = { available: boolean; price?: number; label?: string; distanceKm?: number; reason?: string } | null;

const LOCAL_WHY: Record<string, string> = {
  out_of_radius: 'Lokasi Anda di luar jangkauan kurir toko.', no_location: 'Toko belum mengatur lokasinya.',
  disabled: 'Kurir toko tidak tersedia.', invalid: 'Titik lokasi tidak valid. Geser pin ke lokasi Anda.',
};

async function fetchRegions(parent: string): Promise<Opt[]> {
  const res = await fetch(`/api/regions?parent=${parent}`);
  return res.ok ? res.json() : [];
}

export function CheckoutForm(props: {
  slug: string; action: (prev: ActionState, fd: FormData) => Promise<ActionState>; provinces: Opt[]; methods: PayMethod[]; subtotal: number; waHref: string | null;
  shipping: { courier: boolean; local: boolean; maxRadiusKm: number; pickup: boolean; pickupInstructions: string | null };
}) {
  const available = (['courier', 'local', 'pickup'] as Method[]).filter((m) => props.shipping[m]);
  const [method, setMethod] = useState<Method>(available[0] ?? 'courier');
  const [province, setProvince] = useState('');
  const [cities, setCities] = useState<Opt[]>([]);
  const [city, setCity] = useState('');
  const [districts, setDistricts] = useState<Opt[]>([]);
  const [district, setDistrict] = useState('');
  const [quote, setQuote] = useState<Quote>(null);
  const [point, setPoint] = useState<Point | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [regionLoading, setRegionLoading] = useState<'city' | 'district' | null>(null);
  const [busy, setBusy] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [pay, setPay] = useState(props.methods[0]?.id ?? '');

  function switchMethod(m: Method) { setMethod(m); setQuote(null); setQuoteError(null); if (m === 'local' && point) setPoint({ ...point }); }

  async function onProvince(code: string) {
    setProvince(code); setCity(''); setDistrict(''); setCities([]); setDistricts([]); setQuote(null); setQuoteError(null);
    if (!code) return;
    setRegionLoading('city'); setBusy(true);
    try { setCities(await fetchRegions(code)); }
    catch { setQuoteError('Gagal memuat daftar kota. Coba lagi.'); }
    finally { setRegionLoading(null); setBusy(false); }
  }
  async function onCity(code: string) {
    setCity(code); setDistrict(''); setDistricts([]); setQuote(null); setQuoteError(null);
    if (!code) return;
    setRegionLoading('district'); setBusy(true);
    try {
      const [d, s] = await Promise.all([
        fetchRegions(code),
        fetch(`/api/shipping?store=${props.slug}&method=courier&city=${code}`).then((r) => (r.ok ? r.json() : { available: false })),
      ]);
      setDistricts(d); setQuote(s);
    } catch {
      setQuote({ available: false });
      setQuoteError('Gagal menghitung ongkir. Coba lagi.');
    } finally {
      setRegionLoading(null); setBusy(false);
    }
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
  const canSubmit = !!pay && !busy && (method === 'pickup' || (quote?.available && (method === 'local' ? !!point : !!district)));
  const missingHint = !pay
    ? 'Pilih metode pembayaran.'
    : busy
      ? 'Menunggu perhitungan ongkir.'
      : method === 'local' && !point
        ? 'Tentukan titik lokasi di peta.'
        : method === 'courier' && !district
          ? 'Lengkapi provinsi, kota, kecamatan, dan alamat.'
          : !quote?.available
            ? 'Ongkir belum tersedia. Periksa kembali alamat atau lokasi Anda.'
            : '';
  const label: Record<Method, string> = { courier: 'Ekspedisi', local: 'Kurir toko', pickup: 'Ambil di toko' };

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

      {method === 'courier' && (
        <section className="card stack">
          <h2>Alamat pengiriman</h2>
          <div className="field">
            <label htmlFor="provinceCode">Provinsi</label>
            <select id="provinceCode" name="provinceCode" value={province} onChange={(e) => onProvince(e.target.value)} required aria-invalid={f('provinceCode').invalid || undefined} aria-describedby={f('provinceCode').describedBy}>
              <option value="">Pilih provinsi</option>
              {props.provinces.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
            </select>
            {err('provinceCode')}
          </div>
          <div className="field">
            <label htmlFor="cityCode">Kota/kabupaten</label>
            <select id="cityCode" name="cityCode" value={city} onChange={(e) => onCity(e.target.value)} disabled={!province || regionLoading === 'city'} aria-busy={regionLoading === 'city'} required aria-invalid={f('cityCode').invalid || undefined} aria-describedby={f('cityCode').describedBy}>
              <option value="">{regionLoading === 'city' ? 'Memuat...' : 'Pilih kota/kabupaten'}</option>
              {cities.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
            {err('cityCode')}
          </div>
          <div className="field">
            <label htmlFor="districtCode">Kecamatan</label>
            <select id="districtCode" name="districtCode" value={district} onChange={(e) => setDistrict(e.target.value)} disabled={!city || regionLoading === 'district'} aria-busy={regionLoading === 'district'} required aria-invalid={f('districtCode').invalid || undefined} aria-describedby={f('districtCode').describedBy}>
              <option value="">{regionLoading === 'district' ? 'Memuat...' : 'Pilih kecamatan'}</option>
              {districts.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
            </select>
            {err('districtCode')}
          </div>
          <div className="field">
            <label htmlFor="address">Alamat lengkap</label>
            <textarea id="address" name="address" rows={3} required minLength={8} maxLength={300} placeholder="Jalan, nomor rumah, RT/RW, patokan" defaultValue={state?.values?.address ?? ''} aria-invalid={f('address').invalid || undefined} aria-describedby={f('address').describedBy} />
            {err('address')}
          </div>
        </section>
      )}

      {method === 'local' && (
        <section className="card stack">
          <h2>Lokasi pengantaran</h2>
          <p className="muted small">Geser pin atau ketuk peta di lokasi rumah Anda. Jangkauan kurir toko maksimal {props.shipping.maxRadiusKm} km.</p>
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
          <h2>Ambil di toko</h2>
          <p className="muted">{props.shipping.pickupInstructions || 'Pesanan dapat diambil di toko setelah pembayaran diverifikasi.'}</p>
        </section>
      )}

      {method !== 'pickup' && (
        <section className="card stack" aria-live="polite">
          <h2>Ongkir</h2>
          {method === 'courier' && !city && <p className="muted">Pilih kota/kabupaten untuk melihat ongkir.</p>}
          {method === 'local' && !point && <p className="muted">Tentukan lokasi pengantaran di peta.</p>}
          {((method === 'courier' && city) || (method === 'local' && point)) && quote === null && (
            <p className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="spinner" aria-hidden="true" />Menghitung ongkir...
            </p>
          )}
          {quoteError && <p className="error" role="alert">{quoteError}</p>}
          {quote?.available && (
            <div className="row">
              <span>{method === 'local' ? `Kurir toko (${(quote.distanceKm ?? 0).toFixed(1)} km)` : `Ekspedisi (${quote.label})`}</span>
              <strong>{formatRupiah(quote.price ?? 0)}</strong>
            </div>
          )}
          {quote && !quote.available && !quoteError && (
            <div className="stack">
              <p className="error">{method === 'local' ? LOCAL_WHY[quote.reason ?? 'invalid'] : 'Toko belum melayani pengiriman ke kota ini.'}</p>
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
        <div className="row"><span className="muted">Ongkir</span><span>{fee === null ? '-' : formatRupiah(fee)}</span></div>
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
