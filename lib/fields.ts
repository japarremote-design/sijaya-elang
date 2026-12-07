/**
 * Daftar semua kolom isian usulan (sama dengan kolom Rekap Data BCAD + tambahan).
 * Aturan wajib/tidak diatur admin (settings.required); `defaultRequired` hanya nilai awal.
 */
export type FType = 'text' | 'textarea' | 'tel' | 'email' | 'digits' | 'year' | 'select' | 'radio' | 'check' | 'riwayat';

export interface FieldDef {
  key: string;
  label: string;
  type: FType;
  section: string;
  options?: readonly string[];
  /** disimpan di properti Submission (bukan di `extra`) */
  core?: boolean;
  defaultRequired: boolean;
  placeholder?: string;
  max?: number;
}

export const SECTIONS = ['Juru input', 'Pengusul', 'Profil kandidat', 'Identitas dan kontak', 'Keanggotaan dan UPA', 'Riwayat organisasi', 'Kelengkapan dokumen', 'Catatan'] as const;

export const NIKAH = ['Belum Menikah', 'Sudah Menikah', 'Cerai Hidup', 'Cerai Mati'] as const;
export const ASN = ['PNS', 'ASN', 'BUMN', 'BUMD', 'Bukan ASN/PNS', 'Tidak Tahu'] as const;
export const JENJANG = ['Pelopor', 'Penggerak', 'Pendukung', 'Belum Anggota', 'Tidak Tahu'] as const;
export const YATIDAK = ['Ya', 'Tidak'] as const;
export const ANGGOTA = ['Anggota Partai', 'Non-anggota'] as const;
export const UPA_AKTIF = ['Ya', 'Tidak', 'Sedang diproses'] as const;
export const DOMISILI = ['Sama dengan alamat KTP', 'Berbeda (isi alamat)'] as const;

export const DOK = [
  { key: 'dokPasFoto', label: 'Pas foto 4×6 cm', docx: 'Pas foto 4×6 cm' },
  { key: 'dokCv', label: 'Daftar riwayat hidup (CV)', docx: 'Daftar riwayat hidup (CV)' },
  { key: 'dokKtp', label: 'Fotokopi KTP', docx: 'Fotokopi KTP' },
  { key: 'dokIjazah', label: 'Fotokopi ijazah terakhir', docx: 'Fotokopi ijazah terakhir' },
  { key: 'dokFj3', label: 'FJ-3 Profil basis sosial dan jaringan', docx: 'FJ-3 Profil basis sosial dan jaringan' },
  { key: 'dokFj2', label: 'FJ-2 Surat kesediaan bermeterai', docx: 'FJ-2 Surat kesediaan bermeterai (setelah terpilih Timsel)' },
] as const;

export const FIELDS: FieldDef[] = [
  // Juru input
  { key: 'juruInput', label: 'Nama juru input', type: 'text', section: 'Juru input', core: true, defaultRequired: false },
  // Pengusul
  { key: 'saluran', label: 'Jalur pengusul', type: 'select', section: 'Pengusul', core: true, defaultRequired: true },
  { key: 'namaPengusul', label: 'Nama pengusul', type: 'text', section: 'Pengusul', core: true, defaultRequired: true },
  { key: 'hpPengusul', label: 'HP pengusul', type: 'tel', section: 'Pengusul', core: true, defaultRequired: true, placeholder: '08xxxxxxxxxx' },
  { key: 'jabatanPengusul', label: 'Jabatan pengusul', type: 'text', section: 'Pengusul', defaultRequired: false },
  { key: 'alasanPengusulan', label: 'Alasan pengusulan (ringkas)', type: 'textarea', section: 'Pengusul', defaultRequired: false, max: 400 },
  // Profil kandidat
  { key: 'namaKandidat', label: 'Nama lengkap kandidat (sesuai KTP)', type: 'text', section: 'Profil kandidat', core: true, defaultRequired: true },
  { key: 'namaPanggilan', label: 'Nama panggilan', type: 'text', section: 'Profil kandidat', defaultRequired: true },
  { key: 'jenisKelamin', label: 'Jenis kelamin', type: 'radio', section: 'Profil kandidat', core: true, defaultRequired: true },
  { key: 'statusNikah', label: 'Status pernikahan', type: 'select', options: NIKAH, section: 'Profil kandidat', defaultRequired: true },
  { key: 'tempatLahir', label: 'Tempat lahir', type: 'text', section: 'Profil kandidat', defaultRequired: false },
  { key: 'tanggalLahir', label: 'Tanggal lahir / usia', type: 'text', section: 'Profil kandidat', core: true, defaultRequired: true },
  { key: 'alamatKtp', label: 'Alamat sesuai KTP', type: 'textarea', section: 'Profil kandidat', defaultRequired: true, max: 300 },
  { key: 'domisili', label: 'Alamat domisili', type: 'select', options: DOMISILI, section: 'Profil kandidat', defaultRequired: true },
  { key: 'alamatDomisili', label: 'Alamat domisili (bila berbeda)', type: 'textarea', section: 'Profil kandidat', defaultRequired: true, max: 300 },
  { key: 'asn', label: 'ASN/PNS atau bukan', type: 'select', options: ASN, section: 'Profil kandidat', defaultRequired: true },
  { key: 'jenjang', label: 'Jenjang anggota', type: 'select', options: JENJANG, section: 'Profil kandidat', defaultRequired: true },
  { key: 'dapil', label: 'Dapil', type: 'select', section: 'Profil kandidat', core: true, defaultRequired: true },
  { key: 'kabKotaAsal', label: 'Kabupaten/kota asal kandidat', type: 'select', section: 'Profil kandidat', core: true, defaultRequired: false },
  { key: 'kecamatanAsal', label: 'Kecamatan asal kandidat', type: 'select', section: 'Profil kandidat', core: true, defaultRequired: false },
  { key: 'alasan', label: 'Alasan diusulkan', type: 'textarea', section: 'Profil kandidat', core: true, defaultRequired: true, max: 600 },
  // Identitas dan kontak
  { key: 'nik', label: 'NIK (16 digit)', type: 'digits', section: 'Identitas dan kontak', defaultRequired: false, max: 16, placeholder: '16 digit' },
  { key: 'hpKandidat', label: 'HP / WhatsApp kandidat', type: 'tel', section: 'Identitas dan kontak', core: true, defaultRequired: true, placeholder: '08xxxxxxxxxx' },
  { key: 'email', label: 'E-mail', type: 'email', section: 'Identitas dan kontak', defaultRequired: false },
  { key: 'pendidikan', label: 'Pendidikan terakhir', type: 'select', section: 'Identitas dan kontak', core: true, defaultRequired: false },
  { key: 'pekerjaan', label: 'Pekerjaan / instansi', type: 'text', section: 'Identitas dan kontak', defaultRequired: false },
  { key: 'wajibMundur', label: 'Wajib mundur dari jabatan bila dicalonkan?', type: 'radio', options: YATIDAK, section: 'Identitas dan kontak', defaultRequired: true },
  // Keanggotaan dan UPA
  { key: 'statusAnggota', label: 'Status keanggotaan', type: 'radio', options: ANGGOTA, section: 'Keanggotaan dan UPA', defaultRequired: true },
  { key: 'anggotaSejak', label: 'Anggota Partai sejak tahun', type: 'year', section: 'Keanggotaan dan UPA', defaultRequired: false, placeholder: 'mis. 2015' },
  { key: 'aktifUpa', label: 'Aktif mengikuti UPA', type: 'radio', options: UPA_AKTIF, section: 'Keanggotaan dan UPA', defaultRequired: false },
  { key: 'jabatanStruktur', label: 'Jabatan dalam struktur partai', type: 'text', section: 'Keanggotaan dan UPA', defaultRequired: false },
  { key: 'pembimbingUpa', label: 'Nama pembimbing UPA', type: 'text', section: 'Keanggotaan dan UPA', defaultRequired: false },
  { key: 'hpPembimbing', label: 'HP pembimbing UPA', type: 'tel', section: 'Keanggotaan dan UPA', defaultRequired: false, placeholder: '08xxxxxxxxxx' },
  { key: 'bersediaUpa', label: 'Bersedia mengikuti kegiatan UPA', type: 'radio', options: YATIDAK, section: 'Keanggotaan dan UPA', defaultRequired: true },
  // Riwayat
  { key: 'riwayat', label: 'Riwayat organisasi dan jabatan publik', type: 'riwayat', section: 'Riwayat organisasi', defaultRequired: false },
  // Dokumen
  ...DOK.map((d) => ({ key: d.key, label: d.label, type: 'check' as FType, section: 'Kelengkapan dokumen', defaultRequired: false })),
  // Catatan
  { key: 'catatan', label: 'Catatan', type: 'textarea', section: 'Catatan', defaultRequired: false, max: 400 },
];

export const FIELD_KEYS = FIELDS.map((f) => f.key);
export const EXTRA_FIELDS = FIELDS.filter((f) => !f.core);
export const defaultRequiredMap = (): Record<string, boolean> => Object.fromEntries(FIELDS.map((f) => [f.key, f.defaultRequired]));

export const RIWAYAT_MAX = 5;
/** riwayat disimpan sebagai teks: satu baris per entri "organisasi | jabatan | periode" */
export const parseRiwayat = (s: string) =>
  (s || '')
    .split('\n')
    .map((l) => l.split('|').map((x) => x.trim()))
    .filter((p) => p[0] || p[1] || p[2])
    .map((p) => ({ org: p[0] || '', jabatan: p[1] || '', periode: p[2] || '' }));
export const riwayatText = (s: string) =>
  parseRiwayat(s)
    .map((r) => [r.org, [r.jabatan, r.periode].filter(Boolean).join(', ')].filter(Boolean).join(' — '))
    .join('; ');
