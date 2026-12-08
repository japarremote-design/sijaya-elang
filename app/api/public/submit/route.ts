import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { json, fail, rateLimit, ipOf } from '@/lib/util';
import { parseSubmission, requiredFor } from '@/lib/validate';
import { catat } from '@/lib/log';
import { levelShort } from '@/lib/constants';
import type { Submission } from '@/lib/types';
import crypto from 'crypto';
import { groupFromReq } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!rateLimit(`submit:${ipOf(req)}`, 20, 10 * 60 * 1000)) return fail('Terlalu banyak kiriman. Tunggu beberapa menit.', 429);
  let b: any;
  try {
    b = await req.json();
  } catch {
    return fail('Data tidak terbaca.');
  }
  if (b?.website) return json({ ok: true, id: 'ok' }); // jebakan bot (honeypot)

  const kodeGrup = groupFromReq(req);
  if (!kodeGrup) return fail('Sesi habis. Silakan masuk lagi dengan kode grup.', 401);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  try {
    await mutateData(`usulan ${kodeGrup}`, (d) => {
      const parsed = parseSubmission(b, requiredFor(d, b?.level));
      if ('error' in parsed) throw new Error('__INVALID__' + parsed.error);
      const level = parsed.value.level;
      if (parsed.value.saluran && !d.settings.saluranAktif.includes(parsed.value.saluran)) throw new Error('__INVALID__Jalur ini tidak aktif. Pilih jalur lain.');
      const sub: Submission = { id, createdAt, kodeGrup, ...parsed.value };
      if (!d.settings.levels[level].open) throw new Error('__CLOSED__');
      const g = d.groups.find((x) => x.kode === kodeGrup);
      if (!g || !g.aktif) throw new Error('__NOGROUP__');
      const list = d.settings.dapil?.[level] || [];
      if (sub.dapil && list.length && !list.includes(sub.dapil)) throw new Error('__DAPIL__');
      d.submissions.push(sub);
      catat(d, `grup:${kodeGrup}`, 'usulan.tambah', sub.namaKandidat || '(tanpa nama)', levelShort(level));
    });
  } catch (e: any) {
    if (String(e?.message).startsWith('__INVALID__')) return fail(String(e.message).slice(11), 400);
    if (e?.message === '__CLOSED__') return fail('Pengisian untuk tingkat ini sedang ditutup.', 403);
    if (e?.message === '__DAPIL__') return fail('Dapil tidak ada di daftar. Pilih dapil dari pilihan yang tersedia.', 400);
    if (e?.message === '__NOGROUP__') return fail('Kode grup tidak ditemukan atau tidak aktif.', 404);
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
  return json({ ok: true, id });
}
