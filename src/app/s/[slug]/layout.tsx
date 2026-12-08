import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { cartCookieName, cartCount, parseCart } from '@/lib/cart';
import { getStorefront, getStorefrontBundle } from '@/lib/tenant';
import { SOCIAL_LABEL } from '@/lib/validation';
import { imageUrl } from '@/lib/image-url';
import { getStoreTheme } from '@/lib/storefront-theme';
import { themeVars } from '@/lib/theme';
import { StoreSearch } from '@/components/StoreSearch';
import { StoreWaFab } from '@/components/StoreWaFab';
import { PreviewCartLink } from '@/components/PreviewCartLink';
import { PreviewOrderLink } from '@/components/PreviewOrderLink';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const store = await getStorefront((await params).slug);
  return store.faviconPath ? { icons: { icon: imageUrl(store.faviconPath) } } : {};
}

export default async function StorefrontLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { store, socials, themeConfig } = await getStorefrontBundle(slug);
  const [{ theme, preview }, cookieStore] = await Promise.all([
    getStoreTheme(store.id, themeConfig),
    cookies(),
  ]);
  const count = cartCount(parseCart(cookieStore.get(cartCookieName(slug))?.value));
  const waHref = store.whatsapp
    ? `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(store.waGreeting || `Halo ${store.name}`)}`
    : null;

  return (
    <div className={`page theme-${theme.theme}`} style={themeVars(theme) as CSSProperties}>
      {preview && <div className="preview-bar" role="status">Pratinjau tampilan. Belum dipublikasikan.</div>}
      <header className="topbar">
        <div className="topbar-inner store-bar">
          <Link href={`/s/${slug}`} className="brand">
            {store.logoPath
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={imageUrl(store.logoPath)} alt="" className="brand-logo" />
              : <span className="brand-mark" aria-hidden="true">{store.name.slice(0, 2).toUpperCase()}</span>}
            <span className="ellipsis">{store.name}</span>
          </Link>
          <span className="spacer" />
          <span className="badge badge-demo">DEMO</span>
          <Suspense fallback={null}><PreviewOrderLink slug={slug} /></Suspense>
          <Suspense fallback={null}><PreviewCartLink slug={slug} count={count} /></Suspense>
        </div>
        <Suspense fallback={null}><StoreSearch slug={slug} /></Suspense>
      </header>

      {children}

      <footer className="store-footer">
        <div className="container">
          <strong>{store.name}</strong>
          {store.address && <p className="muted">{store.address}</p>}
          {store.email && <p className="muted">{store.email}</p>}
          {socials.length > 0 && (
            <ul className="chips">
              {socials.map((s) => (
                <li key={s.platform}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">{SOCIAL_LABEL[s.platform]}</a>
                </li>
              ))}
            </ul>
          )}
          <p className="muted small">Situs demo untuk tugas kuliah. Bukan tempat transaksi sungguhan.</p>
        </div>
      </footer>

      <StoreWaFab href={waHref} />
    </div>
  );
}
