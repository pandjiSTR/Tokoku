'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LinkPending } from '@/components/LinkPending';

export function PreviewCartLink({ slug, count }: { slug: string; count: number }) {
  const searchParams = useSearchParams();
  const params = new URLSearchParams();
  const pv = searchParams?.get('pv');
  const demo = searchParams?.get('demo');
  if (pv) params.set('pv', pv);
  if (demo) params.set('demo', demo);
  const qs = params.toString();

  return (
    <Link href={`/s/${slug}/keranjang${qs ? `?${qs}` : ''}`} className="btn btn-secondary btn-sm" aria-label={`Keranjang, ${count} item`}>
      Keranjang{count > 0 && <span className="badge" style={{ marginLeft: 6 }}>{count}</span>}
      <LinkPending />
    </Link>
  );
}
