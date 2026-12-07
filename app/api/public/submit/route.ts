import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { json, fail, clean, normKode, normHp, ageFromDob, rateLimit, ipOf } from '@/lib/util';
import { LEVELS, PENDIDIKAN, JENIS_KELAMIN, SALURAN, LevelKey } from '@/lib/constants';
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

  const level = clean(b.level, 20) as LevelKey;
  if (!LEVELS.some((l) => l.key === level)) return fail('Tingkat pemilihan tidak dikenal.');

  const kodeGrup = groupFromReq(req);
  if (!kodeGrup) return fail('Sesi habis. Silakan masuk lagi dengan kode grup.', 401);
  const namaPengusul = clean(b.namaPengusul, 120);
  const juruInput = clean(b.juruInput, 120);
  const saluran = clean(b.saluran, 40);
  if (saluran && !(SALURAN as readonly string[]).includes(saluran)) return fail('Jalur tidak dikenal.');
  const hpPengusul = normHp(b.hpPengusul);
  if (!namaPengusul) return fail('Nama pengusul wajib diisi.');
  if (!hpPengusul) return fail('HP pengusul wajib diisi dengan nomor yang valid.');

  const hpKandidat = normHp(b.hpKandidat);
  if (hpKandidat === null) return fail('HP kandidat tidak valid.');

  let jenisKelamin = clean(b.jenisKelamin, 20);
  if (jenisKelamin && !(JENIS_KELAMIN as readonly string[]).includes(jenisKelamin)) return fail('Jenis kelamin tidak valid.');
  let pendidikan = clean(b.pendidikan, 30);
  if (pendidikan && !(PENDIDIKAN as readonly string[]).includes(pendidikan)) return fail('Pendidikan tidak valid.');

  let tanggalLahir = clean(b.tanggalLahir, 10);
  let usia = clean(b.usia, 3).replace(/\D/g, '');
  if (tanggalLahir) {
    const age = ageFromDob(tanggalLahir);
    if (age === null || age < 15 || age > 110) return fail('Tanggal lahir tidak valid.');
    usia = String(age);
  } else if (usia) {
    const n = Number(usia);
    if (n < 15 || n > 110) return fail('Usia tidak valid.');
  }

  const sub: Submission = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    kodeGrup,
    juruInput,
    saluran,
    namaPengusul,
    hpPengusul,
    namaKandidat: clean(b.namaKandidat, 120),
    jenisKelamin,
    tanggalLahir,
    usia,
    pendidikan,
    hpKandidat: hpKandidat || '',
    level,
    dapil: clean(b.dapil, 80),
    alasan: clean(b.alasan, 600),
    kabKotaAsal: clean(b.kabKotaAsal, 80),
    kecamatanAsal: clean(b.kecamatanAsal, 80),
  };

  try {
    await mutateData(`usulan: ${level} ${kodeGrup}`, (d) => {
      if (!d.settings.levels[level].open) throw new Error('__CLOSED__');
      const g = d.groups.find((x) => x.kode === kodeGrup);
      if (!g || !g.aktif) throw new Error('__NOGROUP__');
      const list = d.settings.dapil?.[level] || [];
      if (sub.dapil && list.length && !list.includes(sub.dapil)) throw new Error('__DAPIL__');
      d.submissions.push(sub);
    });
  } catch (e: any) {
    if (e?.message === '__CLOSED__') return fail('Pengisian untuk tingkat ini sedang ditutup.', 403);
    if (e?.message === '__DAPIL__') return fail('Dapil tidak ada di daftar. Pilih dapil dari pilihan yang tersedia.', 400);
    if (e?.message === '__NOGROUP__') return fail('Kode grup tidak ditemukan atau tidak aktif.', 404);
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
  return json({ ok: true, id: sub.id });
}
