import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { isAdmin } from './auth';

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export const fail = (message: string, status = 400) => json({ ok: false, error: message }, status);

export function guard(req: NextRequest): NextResponse | null {
  return isAdmin(req) ? null : fail('Belum masuk sebagai admin.', 401);
}

/** Rapikan teks: buang karakter kontrol, rapatkan spasi, batasi panjang. */
export function clean(v: unknown, max = 200): string {
  if (typeof v !== 'string') return v == null ? '' : String(v).slice(0, max);
  return v
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export const normKode = (v: unknown) => clean(v, 40).replace(/\s+/g, '').toUpperCase();

/** Normalisasi nomor HP Indonesia -> hanya angka, diawali 0. Mengembalikan '' bila kosong, null bila tidak valid. */
export function normHp(v: unknown): string | null {
  const raw = clean(v, 30);
  if (!raw) return '';
  let d = raw.replace(/[^\d+]/g, '');
  if (d.startsWith('+62')) d = '0' + d.slice(3);
  else if (d.startsWith('62') && d.length > 10) d = '0' + d.slice(2);
  d = d.replace(/\D/g, '');
  if (d.length < 9 || d.length > 15) return null;
  if (!d.startsWith('0')) d = '0' + d;
  return d;
}

export function ageFromDob(iso: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const y = +m[1],
    mo = +m[2],
    d = +m[3];
  // tanggal harus ada di kalender (tolak bulan 13, 30 Februari, dst.)
  const cek = new Date(Date.UTC(y, mo - 1, d));
  if (cek.getUTCFullYear() !== y || cek.getUTCMonth() !== mo - 1 || cek.getUTCDate() !== d) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age--;
  return age;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export { BULAN, HARI };

export function fmtTanggal(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  if (!m) return '';
  return `${+m[3]} ${BULAN[+m[2] - 1]} ${m[1]}`;
}

// Pembatas laju sederhana (per instance, cukup untuk menahan tebak-tebakan kode).
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) {
    hits.set(key, arr);
    return false;
  }
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return true;
}

// Pembatas percobaan GAGAL (hanya login yang salah dihitung; login benar tidak menambah hitungan).
const fails = new Map<string, number[]>();
export function tooManyFails(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (fails.get(key) || []).filter((t) => now - t < windowMs);
  fails.set(key, arr);
  return arr.length >= max;
}
export function noteFail(key: string) {
  const arr = fails.get(key) || [];
  arr.push(Date.now());
  fails.set(key, arr);
  if (fails.size > 5000) fails.clear();
}
export function safeEq(a: string, b: string): boolean {
  const x = crypto.createHash('sha256').update(a).digest();
  const y = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(x, y);
}

export const ipOf = (req: NextRequest) =>
  req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';

/** Bersihkan teks untuk nama berkas (huruf, angka, spasi, . _ -). */
export const fileSafe = (s: string, max = 60) =>
  String(s || '')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** Awalan nama berkas: "DPD Bangkalan" dari isian admin (Nama DPD kabupaten/kota); kosong bila belum diisi. */
export const dpdPrefix = (d: { settings: { baj?: { kabkota?: string } } }) => {
  const k = fileSafe(d.settings.baj?.kabkota || '', 50);
  return k ? `DPD ${k}` : '';
};

/** Header Content-Disposition aman untuk nama berkas berhuruf non-ASCII. */
export const attach = (name: string) => {
  const ascii = name.normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/["\\]/g, '').trim() || 'unduhan';
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
};
