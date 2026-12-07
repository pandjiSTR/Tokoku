import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { asAnon } from '@/db';
import { banners, categories } from '@/db/schema';
import { listStorefrontProducts } from '@/lib/catalog';
import { PREVIEW_ABOUT, PREVIEW_BANNERS, PREVIEW_CATEGORIES, PREVIEW_CONTACT, PREVIEW_PRODUCTS } from '@/lib/preview-products';
import { getStorefront, getStorefrontBundle } from '@/lib/tenant';
import { getStoreTheme } from '@/lib/storefront-theme';
import { imageUrl } from '@/lib/image-url';
import { ProductCard } from '@/components/ProductCard';
import { SlideCounter } from '@/components/SlideCounter';

type Props = { params: Promise<{ slug: string }>; searchParams?: Promise<{ pv?: string; demo?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const store = await getStorefront((await params).slug);
  return { title: store.name, description: store.description ?? undefined };
}

export default async function StorefrontHome({ params, searchParams }: Props) {
  const [{ slug }, sp, bundle] = await Promise.all([
    params,
    searchParams ?? Promise.resolve<{ pv?: string; demo?: string }>({}),
    params.then((p) => getStorefrontBundle(p.slug)),
  ]);
  const { store, themeConfig } = bundle;
  const { theme, preview } = await getStoreTheme(store.id, themeConfig);
  const showDemo = preview && sp.demo === '1';

  const { cats: dbCats, featured, latest, bannerRows: dbBanners } = await asAnon(async (tx) => {
    const [cats, feat, bannerRows] = await Promise.all([
      tx.select({ name: categories.name, slug: categories.slug }).from(categories)
        .where(eq(categories.storeId, store.id)).orderBy(asc(categories.name)),
      listStorefrontProducts(tx, store.id, { featuredOnly: true, limit: 8 }),
      // Kebijakan RLS hanya meloloskan banner aktif yang sedang dalam jadwal tayang.
      tx.select().from(banners).where(eq(banners.storeId, store.id)).orderBy(asc(banners.position), asc(banners.createdAt)),
    ]);
    const latest = feat.items.length === 0 ? (await listStorefrontProducts(tx, store.id, { limit: 8 })).items : [];
    return { cats, featured: feat.items, latest, bannerRows };
  });
  const cats = showDemo ? PREVIEW_CATEGORIES : dbCats;
  const bannerRows = showDemo ? PREVIEW_BANNERS : dbBanners;
  const shown = showDemo ? PREVIEW_PRODUCTS : (featured.length > 0 ? featured : latest);
  const description = showDemo ? PREVIEW_ABOUT.description : store.description;
  const address = showDemo ? PREVIEW_ABOUT.address : store.address;
  const email = showDemo ? PREVIEW_CONTACT.email : store.email;
  const waHref = showDemo
    ? `https://wa.me/${PREVIEW_CONTACT.whatsapp}?text=${encodeURIComponent(PREVIEW_CONTACT.waGreeting)}`
    : store.whatsapp
      ? `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(store.waGreeting || `Halo ${store.name}`)}`
      : null;

  // Menjaga status pratinjau tetap aktif saat pembeli/editor berpindah halaman.
  const previewQuery = (base = '') => {
    const p = new URLSearchParams(base);
    if (showDemo) {
      if (sp.pv) p.set('pv', sp.pv);
      p.set('demo', '1');
    }
    const qs = p.toString();
    return qs ? `?${qs}` : '';
  };

  const blocks: Record<string, React.ReactNode> = {
    banner: bannerRows.length > 0 && (
      <SlideCounter key="banner" label="Promo">
        <section aria-label="Promo" className="banner-track">
          {bannerRows.map((b) => {
            const img = showDemo ? (
              <div className="banner-img" style={{ display: 'grid', placeItems: 'center', background: 'var(--brand)', color: 'var(--brand-contrast)', aspectRatio: '16 / 7', fontWeight: 800 }}>{b.title}</div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl(b.imagePath)} alt={b.title ?? 'Promo'} loading="lazy" className="banner-img" />
            );
            return b.linkUrl
              ? <a key={b.id} href={b.linkUrl} target="_blank" rel="noopener noreferrer" className="banner-item">{img}</a>
              : <div key={b.id} className="banner-item">{img}</div>;
          })}
        </section>
      </SlideCounter>
    ),
    categories: cats.length > 0 && (
      <section key="categories" aria-label="Kategori" className="stack">
        <h2>Kategori</h2>
        <ul className="chips scroll-x">
          {cats.map((c) => <li key={c.slug}><Link href={`/s/${slug}/katalog${previewQuery(`kategori=${encodeURIComponent(c.slug)}`)}`} className="btn btn-secondary btn-sm">{c.name}</Link></li>)}
        </ul>
      </section>
    ),
    featured_products: (
      <section key="featured" aria-labelledby="unggulan" className="stack">
        <h2 id="unggulan">{showDemo ? 'Produk unggulan' : (featured.length > 0 ? 'Produk unggulan' : 'Produk terbaru')}</h2>
        {shown.length === 0 ? (
          <div className="card empty"><h2>Produk segera hadir</h2><p className="muted">Toko ini belum menampilkan produk.</p></div>
        ) : (
          <div className="product-grid">{shown.map((p) => <ProductCard key={p.id} storeSlug={slug} p={p} preview={showDemo} />)}</div>
        )}
      </section>
    ),
    about: (description || address) && (
      <section key="about" className="card stack" aria-labelledby="tentang">
        <h2 id="tentang">Tentang {store.name}</h2>
        {description && <p>{description}</p>}
        {address && <p className="muted">{address}</p>}
      </section>
    ),
    contact: (waHref || email) && (
      <section key="contact" className="card stack" aria-labelledby="hubungi">
        <h2 id="hubungi">Hubungi kami</h2>
        {email && <p className="muted">{email}</p>}
        {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">Chat WhatsApp</a>}
      </section>
    ),
  };

  return (
    <main className="container wide">
      <section className="hero-card">
        <h1>{store.name}</h1>
        {description && <p>{description}</p>}
        <Link href={`/s/${slug}/katalog${previewQuery()}`} className="btn btn-accent">Lihat semua produk</Link>
      </section>
      {theme.sections.filter((s) => s.visible).map((s) => blocks[s.id] || null)}
    </main>
  );
}
