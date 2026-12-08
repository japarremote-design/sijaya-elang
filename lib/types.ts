import { DAPIL_SUGGEST, SALURAN, type LevelKey } from './constants';
import { defaultRequiredMap } from './fields';

export interface Group {
  kode: string; // selalu huruf besar, tanpa spasi di pinggir
  nama: string;
  saluran: string; // jalur bawaan grup (default di formulir), boleh kosong
  kabkota: string;
  provinsi: string;
  aktif: boolean;
  keterangan?: string;
  deletedAt?: string; // soft delete: disembunyikan, bisa dipulihkan
}

export interface Submission {
  id: string;
  createdAt: string; // ISO
  updatedAt?: string; // ISO, bila pernah diubah
  kodeGrup: string;
  juruInput?: string; // nama juru input (yang mengetik/menginput data)
  saluran?: string; // jalur/saluran pengusul untuk usulan ini
  namaPengusul: string;
  hpPengusul: string;
  namaKandidat: string;
  jenisKelamin: string;
  tanggalLahir: string; // yyyy-mm-dd atau ''
  usia: string; // angka sebagai teks atau ''
  pendidikan: string;
  hpKandidat: string;
  level: LevelKey;
  dapil: string;
  alasan?: string; // alasan diusulkan
  kabKotaAsal: string;
  kecamatanAsal: string;
  extra?: Record<string, string>; // kolom tambahan (lihat lib/fields.ts)
  deletedAt?: string; // soft delete: disembunyikan, bisa dipulihkan
  deletedBy?: string;
}

export interface LogEntry {
  at: string; // ISO
  aktor: string; // 'admin' | 'grup:KODE'
  aksi: string; // mis. usulan.tambah
  objek: string; // ringkas: nama kandidat / kode grup / pengaturan
  rincian?: string;
}

export interface AppData {
  version: 1;
  settings: {
    levels: Record<LevelKey, { open: boolean }>;
    closedMessage: string;
    dapil: Record<LevelKey, string[]>; // daftar pilihan dapil per level, diatur admin
    baj?: { kabkota: string; provinsi: string; tempat: string; tanggal: string }; // isian BAJ-1, diatur admin
    saluranAktif: string[]; // jalur yang tampil di formulir pengusul, diatur admin
    requiredSet?: boolean; // true bila admin sudah menyimpan aturan wajib sendiri
    viewerAktif?: boolean; // user BKAP (hanya lihat) boleh masuk; admin bisa mematikan
    jalurUsers?: boolean; // user per jalur sudah dibuat (sekali saja)
    required: Record<string, boolean>; // aturan wajib diisi per kolom, diatur admin
  };
  groups: Group[];
  submissions: Submission[];
  log: LogEntry[]; // riwayat aktivitas (terbaru di akhir, dibatasi LOG_MAX)
}

export const emptyData = (): AppData => ({
  version: 1,
  settings: {
    levels: {
      dpr_ri: { open: true },
      dprd_prov: { open: true },
      dprd_kab: { open: true },
    },
    closedMessage: 'Pengisian untuk tingkat ini sedang ditutup.',
    dapil: {
      dpr_ri: [...DAPIL_SUGGEST.dpr_ri],
      dprd_prov: [...DAPIL_SUGGEST.dprd_prov],
      dprd_kab: [...DAPIL_SUGGEST.dprd_kab],
    },
    required: defaultRequiredMap(),
    saluranAktif: [...SALURAN],
    baj: { kabkota: '', provinsi: 'Jawa Timur', tempat: '', tanggal: '' },
  },
  groups: [],
  submissions: [],
  log: [],
});
