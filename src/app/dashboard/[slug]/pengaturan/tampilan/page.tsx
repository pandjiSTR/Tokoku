import type { Metadata } from 'next';
import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { asUser } from '@/db';
import { storeSettings } from '@/db/schema';
import { getMyStore } from '@/lib/session';
import { imageUrl } from '@/lib/image-url';
import { parseThemeConfig } from '@/lib/theme';
import { BrandImageCard } from '@/components/BrandImageCard';
import { ThemeEditor } from '@/components/ThemeEditor';
import { removeBrandImage, saveTheme, uploadFavicon, uploadLogo } from './actions';

export const metadata: Metadata = { title: 'Tampilan toko' };

export default async function TampilanPage({ params }: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, store } = await getMyStore(slug);
  const [row] = await asUser(user.id, (tx) => tx.select({ config: storeSettings.config }).from(storeSettings).where(eq(storeSettings.storeId, store.id)).limit(1));

  return (
    <main className="container wide">
      <Link href={`/dashboard/${slug}/pengaturan`} className="muted small">&larr; Pengaturan</Link>
      <h1>Tampilan toko</h1>
      <p className="muted">Tema Minimal atau Bold dengan warna, font, logo, favicon, dan urutan beranda yang bisa Anda sesuaikan. Lihat hasilnya langsung di pratinjau sebelum dipublikasikan.</p>

      <ThemeEditor
        slug={slug}
        initial={parseThemeConfig(row?.config)}
        brandKey={`${store.logoPath ?? ''}|${store.faviconPath ?? ''}`}
        action={saveTheme.bind(null, slug)}
      />

      <section className="grid-2" aria-label="Logo dan favicon">
        <BrandImageCard
          title="Logo"
          inputId="logo"
          label="Gambar logo"
          hint="PNG atau WebP (mendukung latar transparan), atau JPG. Maks. 5 MB. Disarankan rasio 1:1 atau horizontal, min. 256×256 px."
          imageSrc={store.logoPath ? imageUrl(store.logoPath) : null}
          previewClassName="brand-preview"
          alt="Logo toko"
          uploadLabel="Unggah logo"
          removeLabel="Hapus logo"
          uploadAction={uploadLogo.bind(null, slug)}
          removeAction={removeBrandImage.bind(null, slug, 'logo')}
        />
        <BrandImageCard
          title="Favicon"
          inputId="favicon"
          label="Gambar favicon"
          hint="PNG atau WebP (mendukung latar transparan), atau JPG. Maks. 5 MB. Disarankan persegi (1:1), min. 64×64 px (ideal 128×128 px)."
          imageSrc={store.faviconPath ? imageUrl(store.faviconPath) : null}
          previewClassName="brand-preview brand-preview-sm"
          alt="Favicon toko"
          uploadLabel="Unggah favicon"
          removeLabel="Hapus favicon"
          uploadAction={uploadFavicon.bind(null, slug)}
          removeAction={removeBrandImage.bind(null, slug, 'favicon')}
        />
      </section>
    </main>
  );
}
