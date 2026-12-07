'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useId, useRef, useState } from 'react';
import type { Map as LMap, Marker } from 'leaflet';

export type Point = { lat: number; lng: number };

/** Peta OpenStreetMap dengan pin yang dapat digeser, diketuk, atau diatur lewat keyboard. */
export function LocationPicker({ value, onChange, height = 260 }: { value: Point | null; onChange: (p: Point) => void; height?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const place = useRef<((p: Point, fly?: boolean) => void) | null>(null);
  const onChangeRef = useRef(onChange);
  const initial = useRef(value);
  const [ready, setReady] = useState(false);
  const [latText, setLatText] = useState('');
  const [lngText, setLngText] = useState('');
  const [coordError, setCoordError] = useState<string | null>(null);
  const uid = useId();

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!value) return;
    setLatText(value.lat.toFixed(6));
    setLngText(value.lng.toFixed(6));
  }, [value]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !el.current || map.current) return;
      const start = initial.current;
      const m = L.map(el.current).setView(start ? [start.lat, start.lng] : [-2.5, 118], start ? 15 : 5);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
      setReady(true);
      const icon = L.divIcon({ className: 'pin', html: '<span></span>', iconSize: [24, 24], iconAnchor: [12, 24] });

      place.current = (p, fly) => {
        if (marker.current) marker.current.setLatLng([p.lat, p.lng]);
        else {
          marker.current = L.marker([p.lat, p.lng], { icon, draggable: true }).addTo(m);
          marker.current.on('dragend', () => {
            const q = marker.current!.getLatLng();
            onChangeRef.current({ lat: q.lat, lng: q.lng });
          });
        }
        if (fly) m.setView([p.lat, p.lng], Math.max(m.getZoom(), 15));
      };
      if (start) place.current(start);
      m.on('click', (e) => {
        place.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
        onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
      map.current = m;
    })();
    return () => { cancelled = true; map.current?.remove(); map.current = null; marker.current = null; place.current = null; setReady(false); };
  }, []);

  // Posisi diubah dari luar (mis. tombol "Gunakan lokasi saya"): pindahkan pin dan peta.
  useEffect(() => {
    if (value) place.current?.(value, true);
  }, [value]);

  function nudge(dLat: number, dLng: number) {
    const base = value ?? { lat: -2.5, lng: 118 };
    onChange({
      lat: Math.max(-90, Math.min(90, Number((base.lat + dLat).toFixed(6)))),
      lng: Math.max(-180, Math.min(180, Number((base.lng + dLng).toFixed(6)))),
    });
    setCoordError(null);
  }

  function applyCoords() {
    const lat = Number(latText);
    const lng = Number(lngText);
    if (!latText.trim() || !lngText.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setCoordError('Koordinat tidak valid. Lintang -90 sampai 90, bujur -180 sampai 180.');
      return;
    }
    setCoordError(null);
    onChange({ lat, lng });
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="map-box" style={{ height, position: 'relative' }} aria-busy={!ready}>
        <div ref={el} style={{ height: '100%' }} role="application" tabIndex={0} aria-label="Peta lokasi" aria-describedby={`${uid}-help`} />
        {!ready && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 1001, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'var(--surface)', fontSize: 13, pointerEvents: 'none' }}>
            <span className="spinner" aria-hidden="true" />
            <span className="muted">Memuat peta...</span>
          </div>
        )}
      </div>
      <p id={`${uid}-help`} className="muted small">Ketuk peta, geser pin, atau gunakan tombol panah berikut. Jarak tetap dihitung server saat checkout.</p>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => nudge(0.0001, 0)} aria-label="Geser pin ke utara">↑ Utara</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => nudge(-0.0001, 0)} aria-label="Geser pin ke selatan">↓ Selatan</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => nudge(0, 0.0001)} aria-label="Geser pin ke timur">→ Timur</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => nudge(0, -0.0001)} aria-label="Geser pin ke barat">← Barat</button>
      </div>
      <div className="grid-2">
        <div className="field">
          <label htmlFor={`${uid}-lat`}>Lintang (latitude)</label>
          <input id={`${uid}-lat`} inputMode="decimal" value={latText} onChange={(e) => setLatText(e.target.value)} placeholder="-6.200000" />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-lng`}>Bujur (longitude)</label>
          <input id={`${uid}-lng`} inputMode="decimal" value={lngText} onChange={(e) => setLngText(e.target.value)} placeholder="106.800000" />
        </div>
      </div>
      <button type="button" className="btn btn-sm" onClick={applyCoords}>Gunakan koordinat</button>
      {coordError && <p className="error small" role="alert">{coordError}</p>}
    </div>
  );
}
