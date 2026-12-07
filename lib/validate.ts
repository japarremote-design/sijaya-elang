import { clean, normHp, ageFromDob } from './util';
import { LEVELS, PENDIDIKAN, JENIS_KELAMIN, SALURAN, type LevelKey } from './constants';
import type { Submission } from './types';

export type SubmissionFields = Omit<Submission, 'id' | 'createdAt' | 'kodeGrup' | 'updatedAt'>;

/** Validasi + pembersihan isian usulan (dipakai kirim baru dan ubah). */
export function parseSubmission(b: any): { error: string } | { value: SubmissionFields } {
  const level = clean(b?.level, 20) as LevelKey;
  if (!LEVELS.some((l) => l.key === level)) return { error: 'Tingkat pemilihan tidak dikenal.' };

  const namaPengusul = clean(b?.namaPengusul, 120);
  const juruInput = clean(b?.juruInput, 120);
  const saluran = clean(b?.saluran, 40);
  if (saluran && !(SALURAN as readonly string[]).includes(saluran)) return { error: 'Jalur tidak dikenal.' };
  const hpPengusul = normHp(b?.hpPengusul);
  if (!namaPengusul) return { error: 'Nama pengusul wajib diisi.' };
  if (!hpPengusul) return { error: 'HP pengusul wajib diisi dengan nomor yang valid.' };

  const hpKandidat = normHp(b?.hpKandidat);
  if (hpKandidat === null) return { error: 'HP kandidat tidak valid.' };

  const jenisKelamin = clean(b?.jenisKelamin, 20);
  if (jenisKelamin && !(JENIS_KELAMIN as readonly string[]).includes(jenisKelamin)) return { error: 'Jenis kelamin tidak valid.' };
  const pendidikan = clean(b?.pendidikan, 30);
  if (pendidikan && !(PENDIDIKAN as readonly string[]).includes(pendidikan)) return { error: 'Pendidikan tidak valid.' };

  const tanggalLahir = clean(b?.tanggalLahir, 10);
  let usia = clean(b?.usia, 3).replace(/\D/g, '');
  if (tanggalLahir) {
    const age = ageFromDob(tanggalLahir);
    if (age === null || age < 15 || age > 110) return { error: 'Tanggal lahir tidak valid.' };
    usia = String(age);
  } else if (usia) {
    const n = Number(usia);
    if (n < 15 || n > 110) return { error: 'Usia tidak valid.' };
  }

  return {
    value: {
      juruInput,
      saluran,
      namaPengusul,
      hpPengusul,
      namaKandidat: clean(b?.namaKandidat, 120),
      jenisKelamin,
      tanggalLahir,
      usia,
      pendidikan,
      hpKandidat: hpKandidat || '',
      level,
      dapil: clean(b?.dapil, 80),
      alasan: clean(b?.alasan, 600),
      kabKotaAsal: clean(b?.kabKotaAsal, 80),
      kecamatanAsal: clean(b?.kecamatanAsal, 80),
    },
  };
}
