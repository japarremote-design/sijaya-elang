import { NextRequest, NextResponse } from 'next/server';
import { readData } from '@/lib/store';
import { fail, normKode, rateLimit, ipOf } from '@/lib/util';
import { GROUP_COOKIE, VIEW_COOKIE, VIEWER_KODE, makeGroupToken, makeViewToken, passwordOfKode, cookieOptions } from '@/lib/auth';
import { mutateData } from '@/lib/store';
import { catat } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Masuk pengusul: pengguna = kode grup, kata sandi = kode grup dibalik.
export async function POST(req: NextRequest) {
  if (!rateLimit(`glogin:${ipOf(req)}`, 40, 10 * 60 * 1000)) return fail('Terlalu banyak percobaan. Tunggu beberapa menit.', 429);
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const kode = normKode(b?.kode);
  const sandi = normKode(b?.sandi);
  if (!kode || !sandi) return fail('Isi user dan kata sandi.');
  if (kode === VIEWER_KODE) {
    if (sandi !== passwordOfKode(VIEWER_KODE)) return fail('User atau kata sandi salah.', 401);
    try {
      await mutateData('bkap masuk', (d) => catat(d, `lihat:${VIEWER_KODE}`, 'lihat.masuk', VIEWER_KODE, `IP ${ipOf(req)}`));
    } catch {}
    const res = NextResponse.json({ ok: true, kode: VIEWER_KODE, nama: 'BKAP (hanya lihat)', saluran: '', viewer: true });
    res.cookies.delete(GROUP_COOKIE);
    res.cookies.set(VIEW_COOKIE, makeViewToken(), cookieOptions());
    return res;
  }
  try {
    const d = await readData();
    const g = d.groups.find((x) => x.kode === kode);
    if (!g || !g.aktif || sandi !== passwordOfKode(kode)) return fail('User atau kata sandi salah.', 401);
    const res = NextResponse.json({ ok: true, kode: g.kode, nama: g.nama, saluran: g.saluran || '' });
    res.cookies.delete(VIEW_COOKIE);
    res.cookies.set(GROUP_COOKIE, makeGroupToken(g.kode), cookieOptions());
    return res;
  } catch (e: any) {
    return fail(e?.message || 'Gagal masuk.', 500);
  }
}
