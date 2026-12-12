import { NextRequest, NextResponse } from 'next/server';
// Cheap gate: pages need a session cookie; real verification + role checks happen server-side in getSession()/requirePermission().
export function middleware(req: NextRequest) {
  const has = req.cookies.get('av_session');
  const p = req.nextUrl.pathname;
  if (!has && (p.startsWith('/dashboard') || p.startsWith('/generate') || p.startsWith('/decode') || p.startsWith('/stock') || p.startsWith('/bulk') || p.startsWith('/labels') || p.startsWith('/rate-chart') || p.startsWith('/tests') || p.startsWith('/rate-checks') || p.startsWith('/settings') || p.startsWith('/records') || p.startsWith('/items'))) return NextResponse.redirect(new URL('/login', req.url));
  return NextResponse.next();
}
export const config = { matcher: ['/dashboard/:path*', '/generate/:path*', '/decode/:path*', '/stock/:path*', '/bulk/:path*', '/labels/:path*', '/rate-chart/:path*', '/tests/:path*', '/rate-checks/:path*', '/settings/:path*', '/records/:path*', '/items/:path*'] };
