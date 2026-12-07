import crypto from 'crypto';
import type { NextRequest } from 'next/server';

export const COOKIE = 'sj_admin';
const TTL_MS = 12 * 60 * 60 * 1000;

const secret = () =>
  process.env.SESSION_SECRET || `${process.env.ADMIN_PASSWORD || ''}|${process.env.GITHUB_TOKEN || ''}|sijaya-elang`;

const sign = (payload: string) => crypto.createHmac('sha256', secret()).update(payload).digest('hex');

export function makeToken() {
  const exp = String(Date.now() + TTL_MS);
  return `${exp}.${sign(exp)}`;
}

export function checkPassword(pw: string) {
  const real = process.env.ADMIN_PASSWORD || '';
  if (!real) return false;
  const a = crypto.createHash('sha256').update(pw).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isAdmin(req: NextRequest) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const v = req.cookies.get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split('.');
  if (!exp || !sig) return false;
  if (Number(exp) < Date.now()) return false;
  const good = sign(exp);
  if (good.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig));
}

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: TTL_MS / 1000,
});

// ───── Login pengusul (per kode grup) ─────
// Nama pengguna = kode grup; kata sandi = kode grup dibalik (mis. 26D101L -> L101D62).
export const GROUP_COOKIE = 'sj_grp';

export const passwordOfKode = (kode: string) => kode.split('').reverse().join('');

export function makeGroupToken(kode: string) {
  const body = `${Buffer.from(kode, 'utf8').toString('base64url')}.${Date.now() + TTL_MS}`;
  return `${body}.${sign(`grp:${body}`)}`;
}

export function groupFromReq(req: NextRequest): string | null {
  const v = req.cookies.get(GROUP_COOKIE)?.value;
  if (!v) return null;
  const [k, exp, sig] = v.split('.');
  if (!k || !exp || !sig) return null;
  if (Number(exp) < Date.now()) return null;
  const good = sign(`grp:${k}.${exp}`);
  if (good.length !== sig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  try {
    return Buffer.from(k, 'base64url').toString('utf8') || null;
  } catch {
    return null;
  }
}
