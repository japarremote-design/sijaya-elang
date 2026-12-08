import { NextResponse } from 'next/server';
import { GROUP_COOKIE, VIEW_COOKIE } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(GROUP_COOKIE, '', { path: '/', maxAge: 0 });
  res.cookies.set(VIEW_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
