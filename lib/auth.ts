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
// Nama pengguna = kode grup; kata sandi: lihat passwordOfKode().
export const GROUP_COOKIE = 'sj_grp';

const SANDI_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I agar tidak membingungkan
export const secretMode = () => !!process.env.GROUP_SECRET;

/**
 * Kata sandi grup.
 * - Bila GROUP_SECRET diisi di Environment Variables: 6 karakter acak turunan (HMAC) dari kode + rahasia, tidak bisa ditebak dari kode.
 * - Bila belum diisi: kode grup dibalik (mudah ditebak).
 */
export const passwordOfKode = (kode: string) => {
  const s = process.env.GROUP_SECRET;
  if (!s) return kode.split('').reverse().join('');
  const h = crypto.createHmac('sha256', s).update(`sandi:${kode}`).digest();
  let out = '';
  for (let i = 0; i < 6; i++) out += SANDI_ALPHABET[h[i] % 32];
  return out;
};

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

// ───── User khusus "hanya lihat" (BKAP) ─────
// Masuk lewat halaman login yang sama; hanya bisa membuka halaman pantau, tanpa unduh/cetak/ubah.
export const VIEWER_KODE = 'BKAP';
export const VIEW_COOKIE = 'sj_view';

export function makeViewToken() {
  const exp = String(Date.now() + TTL_MS);
  return `${exp}.${sign(`view:${exp}`)}`;
}

export function isViewer(req: NextRequest) {
  const v = req.cookies.get(VIEW_COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(`view:${exp}`);
  if (good.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig));
}
