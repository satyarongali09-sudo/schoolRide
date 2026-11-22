import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// Public routes that bypass session validation
const PUBLIC_PATHS = [
  '/',
  '/download',
  '/register',
  '/register/school',
  '/register/college',
  '/register/success',
  '/institution/login',
  '/institution/forgot-password',
  '/institution/pending-approval',
  '/login',
];

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // 1. Immediately allow static assets, images, and telemetry endpoints
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.startsWith('/api/') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // 2. Immediately allow public marketing, registration, and login routes
  if (PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  // 3. For protected institutional routes:
  // (/institution/dashboard, /institution/students, /institution/fleet, etc.)
  if (pathname.startsWith('/institution') || pathname.startsWith('/students') || pathname.startsWith('/fleet') || pathname.startsWith('/drivers') || pathname.startsWith('/routes')) {
    // Check for demo/dev cookie or auth cookies
    const demoRoleCookie = request.cookies.get('schoolride_demo_role');
    const authSessionCookie = request.cookies.get('sb-kgzmxozajbpqkjxpbmtt-auth-token') || request.cookies.get('sb-access-token');

    if (demoRoleCookie?.value || authSessionCookie?.value || process.env.NODE_ENV === 'development') {
      return NextResponse.next();
    }

    // Redirect unauthenticated user to institution login
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/institution/login';
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
