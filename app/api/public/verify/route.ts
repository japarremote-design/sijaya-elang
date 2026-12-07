import { NextRequest } from 'next/server';
import { readData } from '@/lib/store';
import { json, fail, normKode, rateLimit, ipOf } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!rateLimit(`verify:${ipOf(req)}`, 30, 10 * 60 * 1000)) return fail('Terlalu sering mencoba. Tunggu beberapa menit.', 429);
  let body: any = {};
  try {
    body = await req.json();
  } catch {}
  const kode = normKode(body?.kode);
  if (!kode) return fail('Kode grup belum diisi.');
  try {
    const d = await readData();
    const g = d.groups.find((x) => x.kode === kode);
    if (!g || !g.aktif) return fail('Kode grup tidak ditemukan atau tidak aktif.', 404);
    return json({ ok: true, kode: g.kode, nama: g.nama });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memeriksa kode.', 500);
  }
}
