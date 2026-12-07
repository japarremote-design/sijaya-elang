import type { AppData, LogEntry } from './types';

export const LOG_MAX = 1500;

/** Catat satu aktivitas ke riwayat (dipanggil di dalam mutateData supaya tersimpan bersama perubahannya). */
export function catat(d: AppData, aktor: string, aksi: string, objek: string, rincian?: string) {
  const e: LogEntry = { at: new Date().toISOString(), aktor, aksi, objek: String(objek || '').slice(0, 120) };
  if (rincian) e.rincian = String(rincian).slice(0, 300);
  if (!Array.isArray(d.log)) d.log = [];
  d.log.push(e);
  if (d.log.length > LOG_MAX) d.log.splice(0, d.log.length - LOG_MAX);
}

const LBL: Record<string, string> = {
  namaPengusul: 'nama pengusul', hpPengusul: 'HP pengusul', saluran: 'jalur', juruInput: 'juru input', namaKandidat: 'nama kandidat',
  jenisKelamin: 'jenis kelamin', tanggalLahir: 'tanggal lahir', usia: 'usia', pendidikan: 'pendidikan', hpKandidat: 'HP kandidat',
  dapil: 'dapil', alasan: 'alasan', kabKotaAsal: 'kab/kota asal', kecamatanAsal: 'kecamatan asal',
};

/** Daftar nama kolom yang berubah antara dua versi usulan (tanpa menyimpan isinya). */
export function kolomBerubah(a: any, b: any): string {
  const out: string[] = [];
  for (const k of Object.keys(LBL)) if ((a?.[k] ?? '') !== (b?.[k] ?? '')) out.push(LBL[k]);
  const ea = a?.extra || {}, eb = b?.extra || {};
  const n = new Set([...Object.keys(ea), ...Object.keys(eb)]);
  let x = 0;
  for (const k of n) if ((ea[k] ?? '') !== (eb[k] ?? '')) x++;
  if (x) out.push(`${x} kolom tambahan`);
  return out.join(', ');
}
