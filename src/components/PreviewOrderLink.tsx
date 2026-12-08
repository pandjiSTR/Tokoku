'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LinkPending } from '@/components/LinkPending';

export function PreviewOrderLink({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const params = new URLSearchParams();
  const pv = searchParams?.get('pv');
  const demo = searchParams?.get('demo');
  if (pv) params.set('pv', pv);
  if (demo) params.set('demo', demo);
  const qs = params.toString();

  return (
    <Link href={`/s/${slug}/pesanan${qs ? `?${qs}` : ''}`} className="btn btn-secondary btn-sm" aria-label="Lihat pesanan saya">
      Pesanan
      <LinkPending />
    </Link>
  );
}
