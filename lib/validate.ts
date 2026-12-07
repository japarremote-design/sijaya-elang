import { clean, normHp, ageFromDob } from './util';
import { LEVELS, PENDIDIKAN, JENIS_KELAMIN, SALURAN, type LevelKey } from './constants';
import { FIELDS, EXTRA_FIELDS, RIWAYAT_MAX, defaultRequiredMap } from './fields';
import type { Submission } from './types';

export type SubmissionFields = Omit<Submission, 'id' | 'createdAt' | 'kodeGrup' | 'updatedAt'>;

/** Aturan wajib untuk satu level: dapil tidak diwajibkan bila admin belum mengisi daftar dapil level itu. */
export function requiredFor(d: { settings: { required: Record<string, boolean>; dapil: Record<string, string[]> } }, level: string): Record<string, boolean> {
  const r = { ...d.settings.required };
  if (!(d.settings.dapil?.[level] || []).length) r.dapil = false;
  return r;
}

/** Validasi + pembersihan isian usulan (dipakai kirim baru dan ubah). `required` = aturan wajib dari admin. */
export function parseSubmission(b: any, required: Record<string, boolean> = defaultRequiredMap()): { error: string } | { value: SubmissionFields } {
  const level = clean(b?.level, 20) as LevelKey;
  if (!LEVELS.some((l) => l.key === level)) return { error: 'Tingkat pemilihan tidak dikenal.' };

  const namaPengusul = clean(b?.namaPengusul, 120);
  const juruInput = clean(b?.juruInput, 120);
  const saluran = clean(b?.saluran, 40);
  if (saluran && !(SALURAN as readonly string[]).includes(saluran)) return { error: 'Jalur tidak dikenal.' };
  const hpPengusul = normHp(b?.hpPengusul);
  if (hpPengusul === null) return { error: 'HP pengusul tidak valid.' };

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

  // kolom tambahan
  const extra: Record<string, string> = {};
  const src = b?.extra && typeof b.extra === 'object' ? b.extra : {};
  for (const f of EXTRA_FIELDS) {
    const raw = src[f.key];
    let v = '';
    if (f.type === 'riwayat') {
      const rows = String(raw ?? '')
        .split('\n')
        .slice(0, RIWAYAT_MAX)
        .map((l) => l.split('|').slice(0, 3).map((x) => clean(x, 120)).join(' | '))
        .filter((l) => l.replace(/\|/g, '').trim());
      v = rows.join('\n');
    } else if (f.type === 'check') {
      v = raw === 'Ya' || raw === true ? 'Ya' : '';
    } else {
      v = clean(raw, f.max || 120);
      if (f.type === 'textarea') v = clean(raw, f.max || 300);
      if (v && f.options && !f.options.includes(v)) return { error: `${f.label} tidak valid.` };
      if (v && f.type === 'digits') {
        v = v.replace(/\D/g, '');
        if (f.key === 'nik' && v.length !== 16) return { error: 'NIK harus 16 digit.' };
      }
      if (v && f.type === 'year') {
        const y = Number(v);
        if (!/^\d{4}$/.test(v) || y < 1950 || y > new Date().getFullYear() + 1) return { error: `${f.label} tidak valid.` };
      }
      if (v && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { error: 'E-mail tidak valid.' };
      if (v && f.type === 'tel') {
        const n = normHp(v);
        if (n === null) return { error: `${f.label} tidak valid.` };
        v = n || '';
      }
    }
    if (v) extra[f.key] = v;
  }
  if (extra.domisili !== 'Berbeda (isi alamat)') delete extra.alamatDomisili;

  const value: SubmissionFields = {
    juruInput,
    saluran,
    namaPengusul,
    hpPengusul: hpPengusul || '',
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
    extra,
  };

  // aturan wajib dari admin
  for (const f of FIELDS) {
    if (!required[f.key]) continue;
    if (f.key === 'alamatDomisili' && extra.domisili !== 'Berbeda (isi alamat)') continue;
    const filled =
      f.key === 'tanggalLahir' ? !!(tanggalLahir || usia) : f.core ? !!(value as any)[f.key] : !!extra[f.key];
    if (!filled) return { error: `${f.label} wajib diisi.` };
  }
  return { value };
}
