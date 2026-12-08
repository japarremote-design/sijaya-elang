import { NextRequest } from 'next/server';
import { readData } from '@/lib/store';
import { json, fail } from '@/lib/util';
import { isViewer } from '@/lib/auth';
import { SALURAN, levelShort } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Hanya untuk user khusus (BKAP): status tiap grup/UPA (sudah atau belum mengirim usulan) dan daftar usulan ringkas.
// Sengaja tanpa NIK, HP, alamat, dan kolom pribadi lain.
export async function GET(req: NextRequest) {
  if (!isViewer(req)) return fail('Sesi habis. Silakan masuk lagi.', 401);
  try {
    const d = await readData({ fresh: true });
    if (d.settings.viewerAktif === false) return fail('Akses BKAP sedang dimatikan oleh admin.', 401);
    const subs = d.submissions.filter((s) => !s.deletedAt);
    const perGrup = new Map<string, { n: number; last: string }>();
    for (const s of subs) {
      const x = perGrup.get(s.kodeGrup) || { n: 0, last: '' };
      x.n++;
      const t = s.updatedAt || s.createdAt;
      if (t > x.last) x.last = t;
      perGrup.set(s.kodeGrup, x);
    }
    // user bawaan tiap jalur ("Jalur UPA", dst.) hanya akun masuk, bukan unit UPA — tidak ikut daftar status
    const generik = (g: { kode: string; nama: string; saluran: string }) =>
      SALURAN.some((j) => g.saluran === j && g.kode === j.toUpperCase().replace(/[^A-Z0-9]+/g, '-') && g.nama === `Jalur ${j}`);
    const groups = d.groups
      .filter((g) => !g.deletedAt && g.aktif && !generik(g))
      .map((g) => {
        const x = perGrup.get(g.kode);
        return { kode: g.kode, nama: g.nama, saluran: g.saluran || '', kabkota: g.kabkota || '', jumlah: x?.n || 0, terakhir: x?.last || '' };
      })
      .sort((a, b) => a.kode.localeCompare(b.kode, 'id', { numeric: true }));
    const nama = new Map(d.groups.map((g) => [g.kode, g.nama]));
    const usulan = subs
      .map((s) => ({
        id: s.id,
        tanggal: s.createdAt,
        kandidat: s.namaKandidat,
        tingkat: levelShort(s.level),
        dapil: s.dapil || '',
        jalur: s.saluran || '',
        grup: s.kodeGrup,
        namaGrup: nama.get(s.kodeGrup) || '',
      }))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    return json({ ok: true, groups, usulan, jalur: [...SALURAN] });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membaca data.', 500);
  }
}
