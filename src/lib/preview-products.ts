import 'server-only';
import type { CardProduct } from '@/lib/catalog';

/** Data contoh untuk pratinjau tema. ID/slug sengaja bukan UUID agar tidak tertukar dengan data nyata. */
export type PreviewBanner = {
  id: string;
  title: string;
  linkUrl?: string;
  imagePath: string;
  position: number;
};

export const PREVIEW_BANNERS: PreviewBanner[] = [
  { id: 'preview-banner-1', title: 'Promo spesial minggu ini', imagePath: '', position: 0 },
  { id: 'preview-banner-2', title: 'Diskon produk pilihan', imagePath: '', position: 1 },
];

export const PREVIEW_CATEGORIES = [
  { name: 'Kopi', slug: 'kopi' },
  { name: 'Alat Seduh', slug: 'alat-seduh' },
  { name: 'Merchandise', slug: 'merchandise' },
];

export const PREVIEW_PRODUCTS: CardProduct[] = [
  {
    id: 'preview-1', slug: 'preview-kopi-arabika', name: 'Kopi Arabika Gayo',
    price: 45000, comparePrice: 55000, stock: 12, status: 'active', cover: null,
  },
  {
    id: 'preview-2', slug: 'preview-kopi-robusta', name: 'Kopi Robusta Lampung',
    price: 32000, comparePrice: null, stock: 8, status: 'active', cover: null,
  },
  {
    id: 'preview-3', slug: 'preview-v60', name: 'Alat Seduh V60',
    price: 89000, comparePrice: 99000, stock: 5, status: 'active', cover: null,
  },
  {
    id: 'preview-4', slug: 'preview-teko', name: 'Teko Keramik 600 ml',
    price: 120000, comparePrice: null, stock: 0, status: 'active', cover: null,
  },
  {
    id: 'preview-5', slug: 'preview-gula', name: 'Gula Aren Cair',
    price: 18000, comparePrice: null, stock: 20, status: 'active', cover: null,
  },
  {
    id: 'preview-6', slug: 'preview-tote', name: 'Tote Bag Kanvas',
    price: 65000, comparePrice: null, stock: 7, status: 'active', cover: null,
  },
];

export const PREVIEW_ABOUT = {
  description: 'Kami menyajikan biji kopi pilihan dari petani lokal, disangrai segar setiap minggu untuk rasa yang konsisten di rumah maupun di kafe.',
  address: 'Jl. Mawar No. 12, Yogyakarta',
};

export const PREVIEW_CONTACT = {
  email: 'halo@tokokopi.demo',
  whatsapp: '6281234567890',
  waGreeting: 'Halo, saya ingin bertanya tentang produk di toko ini.',
};
