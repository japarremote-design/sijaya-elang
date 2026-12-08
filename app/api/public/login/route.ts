import { NextRequest, NextResponse } from 'next/server';
import { readData, mutateData } from '@/lib/store';
import { fail, normKode, rateLimit, tooManyFails, noteFail, safeEq, ipOf } from '@/lib/util';
import { GROUP_COOKIE, VIEW_COOKIE, VIEWER_KODE, makeGroupToken, makeViewToken, passwordOfKode, cookieOptions } from '@/lib/auth';
import { catat } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WIN = 10 * 60 * 1000;
const MAX_IP = 30; // salah per alamat per 10 menit
const MAX_USER_IP = 10; // salah per user dari satu alamat per 10 menit
const MAX_USER = 60; // cadangan: salah per user dari semua alamat per 10 menit

// Masuk pengusul/BKAP: pengguna = kode grup. Hanya percobaan yang SALAH dihitung untuk penguncian.
export async function POST(req: NextRequest) {
  const ip = ipOf(req);
  if (!rateLimit(`glogin-all:${ip}`, 200, WIN)) return fail('Terlalu banyak percobaan. Tunggu beberapa menit.', 429);
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const kode = normKode(b?.kode);
  const sandi = normKode(b?.sandi);
  if (!kode || !sandi) return fail('Isi user dan kata sandi.');
  const kIp = `gf-ip:${ip}`;
  const kUserIp = `gf-ui:${kode}:${ip}`;
  const kUser = `gf-u:${kode}`;
  if (tooManyFails(kIp, MAX_IP, WIN) || tooManyFails(kUserIp, MAX_USER_IP, WIN) || tooManyFails(kUser, MAX_USER, WIN)) {
    return fail('Terlalu banyak percobaan salah. Tunggu 10 menit lalu coba lagi.', 429);
  }
  const salah = () => {
    noteFail(kIp);
    noteFail(kUserIp);
    noteFail(kUser);
    return fail('User atau kata sandi salah.', 401);
  };
  try {
    const d = await readData();
    if (kode === VIEWER_KODE) {
      if (d.settings.viewerAktif === false || !safeEq(sandi, passwordOfKode(VIEWER_KODE))) return salah();
      try {
        await mutateData('bkap masuk', (x) => catat(x, `lihat:${VIEWER_KODE}`, 'lihat.masuk', VIEWER_KODE, `IP ${ip}`));
      } catch {}
      const res = NextResponse.json({ ok: true, kode: VIEWER_KODE, nama: 'BKAP (hanya lihat)', saluran: '', viewer: true });
      res.cookies.delete(GROUP_COOKIE);
      res.cookies.set(VIEW_COOKIE, makeViewToken(), cookieOptions());
      return res;
    }
    const g = d.groups.find((x) => x.kode === kode);
    if (!g || !g.aktif || g.deletedAt || !safeEq(sandi, passwordOfKode(kode))) return salah();
    const res = NextResponse.json({ ok: true, kode: g.kode, nama: g.nama, saluran: g.saluran || '' });
    res.cookies.delete(VIEW_COOKIE);
    res.cookies.set(GROUP_COOKIE, makeGroupToken(g.kode), cookieOptions());
    return res;
  } catch (e: any) {
    return fail(e?.message || 'Gagal masuk.', 500);
  }
}
