import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // Pratinjau tema: ?pv= diteruskan ke server sebagai header internal. Header kiriman klien selalu dibuang
  // agar tidak bisa dipalsukan; layout tetap memeriksa bahwa pemintanya anggota toko.
  const headers = new Headers(req.headers);
  headers.delete('x-theme-preview');
  const pv = req.nextUrl.searchParams.get('pv');
  const hasPreview = Boolean(pv && pv.length <= 1500 && pathname.startsWith('/s/'));
  if (hasPreview) headers.set('x-theme-preview', pv!);

  // Hanya route dashboard dan pratinjau tema yang butuh cek sesi Auth; storefront publik bebas overhead Auth.
  if (!pathname.startsWith('/dashboard') && !hasPreview) {
    return NextResponse.next({ request: { headers } });
  }

  let res = NextResponse.next({ request: { headers } });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list: CookieToSet[]) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: { headers } });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub && pathname.startsWith('/dashboard')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
