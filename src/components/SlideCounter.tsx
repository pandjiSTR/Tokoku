'use client';
import { useEffect, useRef, useState } from 'react';

export function SlideCounter({ children, label }: { children: React.ReactNode; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const track = ref.current?.firstElementChild;
    if (!track) return;

    const update = () => {
      const items = Array.from(track.children) as HTMLElement[];
      setTotal(items.length);
      if (items.length === 0) {
        setIndex(0);
        return;
      }
      const left = track.getBoundingClientRect().left;
      let nearest = 0;
      let best = Infinity;
      items.forEach((item, i) => {
        const distance = Math.abs(item.getBoundingClientRect().left - left);
        if (distance < best) {
          best = distance;
          nearest = i;
        }
      });
      setIndex(nearest + 1);
    };

    update();
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      track.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  function step(dir: -1 | 1) {
    const track = ref.current?.firstElementChild as HTMLElement | null;
    if (!track) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({
      left: dir * Math.max(track.clientWidth * 0.9, 240),
      behavior: reduce ? 'auto' : 'smooth',
    });
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {children}
      {total > 0 && (
        <div className="slide-controls" role="group" aria-label={label ? `Navigasi ${label.toLowerCase()}` : 'Navigasi slide'}>
          <button type="button" onClick={() => step(-1)} disabled={index <= 1} aria-label="Sebelumnya">&lsaquo;</button>
          <button type="button" onClick={() => step(1)} disabled={index >= total} aria-label="Berikutnya">&rsaquo;</button>
          <span aria-hidden="true" className="badge">{label ? `${label} ` : ''}{index} / {total}</span>
        </div>
      )}
    </div>
  );
}
