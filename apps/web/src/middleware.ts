import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = [
  '/',
  '/download',
  '/updates',
  '/manifest.webmanifest',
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

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.startsWith('/api/') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  if (
    pathname.startsWith('/institution') ||
    pathname.startsWith('/students') ||
    pathname.startsWith('/fleet') ||
    pathname.startsWith('/drivers') ||
    pathname.startsWith('/routes') ||
    pathname.startsWith('/data-center')
  ) {
    const demoRoleCookie = request.cookies.get('schoolride_demo_role');
    const hasSupabaseCookie = request.cookies
      .getAll()
      .some(
        (c) =>
          (c.name.startsWith('sb-') && c.name.includes('-auth-token')) ||
          c.name === 'sb-access-token'
      );

    if (demoRoleCookie?.value || hasSupabaseCookie) {
      return NextResponse.next();
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/institution/login';
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|webmanifest)$).*)',
  ],
};
