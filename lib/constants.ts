export type LevelKey = 'dpr_ri' | 'dprd_prov' | 'dprd_kab';

export const LEVELS: { key: LevelKey; label: string; short: string; fjLabel: string; dapilHint: string }[] = [
  { key: 'dpr_ri', label: 'DPR RI', short: 'DPR RI', fjLabel: 'DPR RI', dapilHint: 'Contoh: Jawa Timur I' },
  {
    key: 'dprd_prov',
    label: 'DPRD Provinsi Jawa Timur',
    short: 'DPRD Prov. Jatim',
    fjLabel: 'DPRD Provinsi',
    dapilHint: 'Contoh: Jawa Timur 1',
  },
  {
    key: 'dprd_kab',
    label: 'DPRD Kabupaten/Kota',
    short: 'DPRD Kab/Kota',
    fjLabel: 'DPRD Kabupaten/Kota',
    dapilHint: 'Contoh: Bangkalan 1',
  },
];

export const levelLabel = (k: string) => LEVELS.find((l) => l.key === k)?.label ?? k;
export const levelShort = (k: string) => LEVELS.find((l) => l.key === k)?.short ?? k;

export const PENDIDIKAN = ['SD/sederajat', 'SMP/sederajat', 'SMA/sederajat', 'Diploma', 'S1/D4', 'S2', 'S3'] as const;

export const SALURAN = [
  'MPP',
  'DPP',
  'DSP',
  'MPW',
  'DPW',
  'DSW',
  'MPD',
  'DPD',
  'DED',
  'DPC',
  'DPRa',
  'Organisasi sayap',
  'UPA',
  'Dewan Pakar',
  'Dewan Penasihat',
  'Masyarakat Kultural',
  'Masyarakat Profesional',
] as const;

export const JENIS_KELAMIN = ['Laki-laki', 'Perempuan'] as const;

// Saran dapil (hanya saran; pengisi bebas mengetik). Admin tetap bisa melihat apa adanya.
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
export const DAPIL_SUGGEST: Record<LevelKey, string[]> = {
  dpr_ri: ROMAN.map((r) => `Jawa Timur ${r}`),
  dprd_prov: Array.from({ length: 12 }, (_, i) => `Jawa Timur ${i + 1}`),
  dprd_kab: [],
};

export const KABKOTA_JATIM = [
  'Kabupaten Bangkalan',
  'Kabupaten Banyuwangi',
  'Kabupaten Blitar',
  'Kabupaten Bojonegoro',
  'Kabupaten Bondowoso',
  'Kabupaten Gresik',
  'Kabupaten Jember',
  'Kabupaten Jombang',
  'Kabupaten Kediri',
  'Kabupaten Lamongan',
  'Kabupaten Lumajang',
  'Kabupaten Madiun',
  'Kabupaten Magetan',
  'Kabupaten Malang',
  'Kabupaten Mojokerto',
  'Kabupaten Nganjuk',
  'Kabupaten Ngawi',
  'Kabupaten Pacitan',
  'Kabupaten Pamekasan',
  'Kabupaten Pasuruan',
  'Kabupaten Ponorogo',
  'Kabupaten Probolinggo',
  'Kabupaten Sampang',
  'Kabupaten Sidoarjo',
  'Kabupaten Situbondo',
  'Kabupaten Sumenep',
  'Kabupaten Trenggalek',
  'Kabupaten Tuban',
  'Kabupaten Tulungagung',
  'Kota Batu',
  'Kota Blitar',
  'Kota Kediri',
  'Kota Madiun',
  'Kota Malang',
  'Kota Mojokerto',
  'Kota Pasuruan',
  'Kota Probolinggo',
  'Kota Surabaya',
];

export const APP_NAME = 'SIJAYA ELANG';
export const APP_TAGLINE = 'Kejayaan setinggi elang';
export const APP_LONG = 'Sistem Informasi Penjaringan dan Penyaringan Bakal Calon Anggota Dewan';
