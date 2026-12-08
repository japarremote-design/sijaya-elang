import { NextRequest, NextResponse } from 'next/server';

// Perlindungan CSRF: permintaan yang mengubah data harus datang dari situs ini sendiri.
// Bila header Origin ada dan hostnya beda dengan situs, tolak. (Klien non-browser tanpa Origin tidak membawa cookie browser.)
export function proxy(req: NextRequest) {
  const m = req.method;
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return NextResponse.next();
  const origin = req.headers.get('origin');
  if (origin) {
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
    let ok = false;
    try {
      ok = new URL(origin).host === host;
    } catch {}
    if (!ok) {
      return NextResponse.json({ ok: false, error: 'Permintaan ditolak (asal tidak cocok).' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  return NextResponse.next();
}

export const config = { matcher: '/api/:path*' };
