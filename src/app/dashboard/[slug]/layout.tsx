import { Suspense } from 'react';
import Link from 'next/link';
import { and, count, eq } from 'drizzle-orm';
import { asUser } from '@/db';
import { orders } from '@/db/schema';
import { Brand } from '@/components/Brand';
import { DashNav } from '@/components/DashNav';
import { SubmitButton } from '@/components/SubmitButton';
import { getMyStore } from '@/lib/session';
import { logout } from '../../login/actions';

async function PendingDashNav({ userId, storeId, slug }: { userId: string; storeId: string; slug: string }) {
  const pendingCount = (await asUser(userId, (tx) => tx.select({ n: count() }).from(orders)
    .where(and(eq(orders.storeId, storeId), eq(orders.status, 'awaiting_verification')))))[0]?.n ?? 0;
  return <DashNav slug={slug} pendingCount={pendingCount} />;
}

export default async function StoreLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, store } = await getMyStore(slug);
  return (
    <div className="page has-bottom-nav">
      <header className="topbar">
        <div className="topbar-inner">
          <Brand href="/dashboard" />
          <span className="spacer" />
          <Link href="/dashboard" className="muted small ellipsis" style={{ fontWeight: 600 }}>{store.name}</Link>
          <Link href={`/s/${slug}`} className="btn btn-ghost btn-sm">Lihat toko</Link>
          <form action={logout}><SubmitButton className="btn btn-ghost btn-sm" pendingText="Keluar...">Keluar</SubmitButton></form>
        </div>
      </header>
      {children}
      <Suspense fallback={<DashNav slug={slug} pendingCount={0} />}>
        <PendingDashNav userId={user.id} storeId={store.id} slug={slug} />
      </Suspense>
    </div>
  );
}
