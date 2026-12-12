import { NextRequest, NextResponse } from 'next/server';
// Cheap gate: pages need a session cookie; real verification + role checks happen server-side in getSession()/requirePermission().
export function middleware(req: NextRequest) {
  const has = req.cookies.get('av_session');
  const p = req.nextUrl.pathname;
  if (p.startsWith('/api/') && ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) { const g = new Headers(req.headers); g.set('x-av-path', p); return NextResponse.next({ request: { headers: g } }); } // scan-only roles are checked against this path on reads too
  // CSRF: browser-sent writes to /api must come from this same site (cookie is also SameSite=Lax).
  if (p.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.get('origin');
    const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim();
    if (origin) { let oh = ''; try { oh = new URL(origin).host; } catch { /* bad origin */ } if (oh !== host) return NextResponse.json({ error: 'Blocked: cross-site request' }, { status: 403 }); }
    const h = new Headers(req.headers); h.set('x-av-path', p);
    return NextResponse.next({ request: { headers: h } });
  }
  if (!has && (p.startsWith('/dashboard') || p.startsWith('/generate') || p.startsWith('/decode') || p.startsWith('/stock') || p.startsWith('/current-stock') || p.startsWith('/bulk') || p.startsWith('/d/') || p.startsWith('/labels') || p.startsWith('/rate-chart') || p.startsWith('/tests') || p.startsWith('/rate-checks') || p.startsWith('/settings') || p.startsWith('/users') || p.startsWith('/activity') || p.startsWith('/records') || p.startsWith('/items') || p.startsWith('/categories') || p.startsWith('/reports'))) { const u = new URL('/login', req.url); u.searchParams.set('next', p + req.nextUrl.search); return NextResponse.redirect(u); }
  return NextResponse.next();
}
export const config = { matcher: ['/api/:path*', '/dashboard/:path*', '/generate/:path*', '/decode/:path*', '/stock/:path*', '/current-stock/:path*', '/bulk/:path*', '/d/:path*', '/labels/:path*', '/rate-chart/:path*', '/tests/:path*', '/rate-checks/:path*', '/settings/:path*', '/users/:path*', '/activity/:path*', '/records/:path*', '/items/:path*', '/categories/:path*', '/reports/:path*'] };
