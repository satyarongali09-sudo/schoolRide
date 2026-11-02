import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'fake_anon_key';

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Skip auth checking for telemetry API, static files, and login page
  const pathname = request.nextUrl.pathname;
  if (
    pathname.startsWith('/api/v1/telemetry') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico')
  ) {
    return supabaseResponse;
  }

  // Check auth user session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If unauthenticated and accessing protected routes, redirect to login
  if (!user && (pathname === '/' || pathname.startsWith('/students') || pathname.startsWith('/fleet') || pathname.startsWith('/drivers') || pathname.startsWith('/routes'))) {
    // In local development or demo mode, if mock cookie exists, allow bypass
    const mockAuthCookie = request.cookies.get('schoolride_demo_role');
    if (mockAuthCookie?.value) {
      return supabaseResponse;
    }

    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
