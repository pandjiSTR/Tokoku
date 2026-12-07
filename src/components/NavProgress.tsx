'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function NavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const firstRender = useRef(true);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setActive(true);
    const timer = window.setTimeout(() => setActive(false), 450);
    return () => window.clearTimeout(timer);
  }, [pathname, search]);

  return (
    <div
      className={`nav-progress${active ? ' active' : ''}`}
      role="progressbar"
      aria-label="Memuat halaman"
      aria-hidden={!active}
    />
  );
}
