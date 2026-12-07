import { DAPIL_SUGGEST, type LevelKey } from './constants';

export interface Group {
  kode: string; // selalu huruf besar, tanpa spasi di pinggir
  nama: string;
  saluran: string;
  kabkota: string;
  provinsi: string;
  aktif: boolean;
  keterangan?: string;
}

export interface Submission {
  id: string;
  createdAt: string; // ISO
  kodeGrup: string;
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
  kabKotaAsal: string;
  kecamatanAsal: string;
}

export interface AppData {
  version: 1;
  settings: {
    levels: Record<LevelKey, { open: boolean }>;
    closedMessage: string;
    dapil: Record<LevelKey, string[]>; // daftar pilihan dapil per level, diatur admin
  };
  groups: Group[];
  submissions: Submission[];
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
  },
  groups: [],
  submissions: [],
});
