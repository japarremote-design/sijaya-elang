import { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { checkPassword, makeToken, COOKIE, cookieOptions } from '@/lib/auth';
import { fail, rateLimit, ipOf } from '@/lib/util';
import { mutateData } from '@/lib/store';
import { catat } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!process.env.ADMIN_PASSWORD) return fail('ADMIN_PASSWORD belum diisi di Environment Variables.', 500);
  if (!rateLimit(`login:${ipOf(req)}`, 8, 10 * 60 * 1000)) return fail('Terlalu banyak percobaan. Tunggu 10 menit.', 429);
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  if (!checkPassword(String(b?.password ?? ''))) return fail('Kata sandi salah.', 401);
  try {
    await mutateData('admin masuk', (d) => catat(d, 'admin', 'admin.masuk', 'Admin', ipOf(req)));
  } catch {}
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, makeToken(), cookieOptions());
  return res;
}
