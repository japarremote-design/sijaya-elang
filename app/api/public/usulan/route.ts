import { NextRequest } from 'next/server';
import { mutateData, readData } from '@/lib/store';
import { json, fail, rateLimit, ipOf } from '@/lib/util';
import { groupFromReq } from '@/lib/auth';
import { parseSubmission, requiredFor } from '@/lib/validate';
import { catat, kolomBerubah } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Daftar usulan milik grup yang sedang masuk (juru input melihat lagi usulannya).
export async function GET(req: NextRequest) {
  const kode = groupFromReq(req);
  if (!kode) return fail('Sesi habis. Silakan masuk lagi.', 401);
  try {
    const d = await readData({ fresh: true });
    const grp = d.groups.find((x) => x.kode === kode);
    if (!grp || !grp.aktif || grp.deletedAt) return fail('Sesi habis. Silakan masuk lagi.', 401);
    const items = d.submissions
      .filter((s) => s.kodeGrup === kode && !s.deletedAt)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return json({ ok: true, items });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membaca usulan.', 500);
  }
}

// Ubah usulan milik grup sendiri (selama tingkatnya masih dibuka).
export async function PATCH(req: NextRequest) {
  if (!rateLimit(`edit:${ipOf(req)}`, 60, 10 * 60 * 1000)) return fail('Terlalu banyak perubahan. Tunggu beberapa menit.', 429);
  const kode = groupFromReq(req);
  if (!kode) return fail('Sesi habis. Silakan masuk lagi.', 401);
  let b: any;
  try {
    b = await req.json();
  } catch {
    return fail('Data tidak terbaca.');
  }
  const id = String(b?.id || '');
  if (!id) return fail('Usulan tidak dikenal.');
  try {
    const saved = await mutateData(`ubah usulan ${kode}`, (d) => {
      const parsed = parseSubmission(b, requiredFor(d, b?.level));
      if ('error' in parsed) throw new Error('__INVALID__' + parsed.error);
      const g = d.groups.find((x) => x.kode === kode);
      if (!g || !g.aktif) throw new Error('__NOGROUP__');
      const s = d.submissions.find((x) => x.id === id && x.kodeGrup === kode && !x.deletedAt);
      if (!s) throw new Error('__NOTFOUND__');
      if (!d.settings.levels[s.level].open) throw new Error('__CLOSED__');
      const list = d.settings.dapil?.[s.level] || [];
      if (parsed.value.dapil && list.length && !list.includes(parsed.value.dapil) && parsed.value.dapil !== s.dapil) throw new Error('__DAPIL__');
      // tingkat tidak boleh diubah; kode grup dan waktu kirim tetap
      if (parsed.value.saluran && parsed.value.saluran !== s.saluran && !d.settings.saluranAktif.includes(parsed.value.saluran)) throw new Error('__INVALID__Jalur ini tidak aktif. Pilih jalur lain.');
      const before = JSON.parse(JSON.stringify(s));
      Object.assign(s, parsed.value, { level: s.level, updatedAt: new Date().toISOString() });
      catat(d, `grup:${kode}`, 'usulan.ubah', s.namaKandidat || '(tanpa nama)', kolomBerubah(before, s) || 'tanpa perubahan data');
      return s;
    });
    return json({ ok: true, item: saved });
  } catch (e: any) {
    const m = e?.message;
    if (String(m).startsWith('__INVALID__')) return fail(String(m).slice(11), 400);
    if (m === '__NOTFOUND__') return fail('Usulan tidak ditemukan.', 404);
    if (m === '__CLOSED__') return fail('Pengisian untuk tingkat ini sudah ditutup, usulan tidak bisa diubah.', 403);
    if (m === '__NOGROUP__') return fail('Kode grup tidak aktif.', 403);
    if (m === '__DAPIL__') return fail('Dapil tidak ada di daftar. Pilih dapil dari pilihan yang tersedia.', 400);
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}
