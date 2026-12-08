import { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { checkPassword, makeToken, COOKIE, cookieOptions } from '@/lib/auth';
import { fail, rateLimit, tooManyFails, noteFail, ipOf } from '@/lib/util';
import { mutateData } from '@/lib/store';
import { catat } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WIN = 10 * 60 * 1000;

export async function POST(req: NextRequest) {
  if (!process.env.ADMIN_PASSWORD) return fail('ADMIN_PASSWORD belum diisi di Environment Variables.', 500);
  const ip = ipOf(req);
  if (!rateLimit(`login-all:${ip}`, 60, WIN)) return fail('Terlalu banyak percobaan. Tunggu 10 menit.', 429);
  // salah per alamat (8) dan cadangan untuk satu-satunya akun admin dari semua alamat (50)
  if (tooManyFails(`af-ip:${ip}`, 8, WIN) || tooManyFails('af-all', 50, WIN)) return fail('Terlalu banyak percobaan salah. Tunggu 10 menit.', 429);
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  if (!checkPassword(String(b?.password ?? ''))) {
    noteFail(`af-ip:${ip}`);
    noteFail('af-all');
    return fail('Kata sandi salah.', 401);
  }
  try {
    await mutateData('admin masuk', (d) => catat(d, 'admin', 'admin.masuk', 'Admin', ip));
  } catch {}
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, makeToken(), cookieOptions());
  return res;
}
