import ExcelJS from 'exceljs';
import type { Group, Submission } from './types';
import { levelLabel } from './constants';
import { fmtTanggal } from './util';
import { DOK, riwayatText } from './fields';

// Urutan kolom sama persis dengan sheet "Rekap Data BCAD" pada FJ-1 (A..AP),
// ditambah kolom bantu di kanan (kode grup, nama grup, asal kandidat, waktu usulan).
const COLS: { h: string; w: number }[] = [
  { h: 'No', w: 5 },
  { h: 'Tingkat pencalonan *', w: 22 },
  { h: 'Dapil *', w: 18 },
  { h: 'Provinsi', w: 14 },
  { h: 'Kabupaten/kota', w: 20 },
  { h: 'Saluran pengusul *', w: 14 },
  { h: 'Nama pengusul / lembaga / PIC *', w: 30 },
  { h: 'No. telepon pengusul *', w: 16 },
  { h: 'Jabatan pengusul', w: 16 },
  { h: 'Alasan pengusulan', w: 22 },
  { h: 'Nama lengkap (KTP) *', w: 28 },
  { h: 'Nama panggilan *', w: 16 },
  { h: 'Jenis kelamin *', w: 12 },
  { h: 'Status pernikahan *', w: 14 },
  { h: 'Alamat KTP *', w: 26 },
  { h: 'Alamat domisili *', w: 22 },
  { h: 'ASN/PNS *', w: 12 },
  { h: 'Jenjang anggota *', w: 14 },
  { h: 'Alasan diusulkan *', w: 22 },
  { h: 'Usia (tahun) *', w: 10 },
  { h: 'NIK (16 digit)', w: 20 },
  { h: 'Tempat, tgl lahir', w: 20 },
  { h: 'No. HP/WA *', w: 16 },
  { h: 'E-mail', w: 20 },
  { h: 'Pendidikan terakhir', w: 14 },
  { h: 'Pekerjaan / instansi', w: 20 },
  { h: 'Wajib mundur dari jabatan? *', w: 14 },
  { h: 'Status keanggotaan *', w: 16 },
  { h: 'Anggota sejak tahun', w: 12 },
  { h: 'Aktif UPA', w: 10 },
  { h: 'Jabatan struktur partai', w: 20 },
  { h: 'Pembimbing UPA', w: 18 },
  { h: 'HP pembimbing UPA', w: 16 },
  { h: 'Bersedia ikut UPA', w: 12 },
  { h: 'Riwayat organisasi & jabatan publik', w: 28 },
  { h: 'Pas foto', w: 9 },
  { h: 'CV', w: 7 },
  { h: 'KTP', w: 7 },
  { h: 'Ijazah', w: 8 },
  { h: 'FJ-3', w: 7 },
  { h: 'FJ-2', w: 7 },
  { h: 'Catatan', w: 20 },
  // tambahan
  { h: 'Kode grup', w: 14 },
  { h: 'Nama grup', w: 28 },
  { h: 'Kab/kota asal kandidat', w: 22 },
  { h: 'Kecamatan asal kandidat', w: 22 },
  { h: 'Waktu usulan (WIB)', w: 18 },
  { h: 'Nama juru input', w: 22 },
];

const GREEN = 'FF1D4A38';
const ORANGE = 'FFFE5000';

function wib(iso: string) {
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export async function buildRekap(subs: Submission[], groups: Group[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SIJAYA ELANG';
  const ws = wb.addWorksheet('Rekap Data BCAD', { views: [{ state: 'frozen', ySplit: 3, xSplit: 0 }] });
  ws.columns = COLS.map((c) => ({ width: c.w }));

  ws.mergeCells(1, 1, 1, 12);
  ws.getCell('A1').value = 'REKAP DATA FJ-1 – USULAN DAN IDENTITAS BCAD (satu baris = satu bakal calon)';
  ws.getCell('A1').font = { bold: true, size: 13, color: { argb: GREEN } };
  ws.mergeCells(2, 1, 2, 12);
  ws.getCell('A2').value =
    'Sumber: SIJAYA ELANG. Kolom yang belum diisi lewat formulir pengusulan dibiarkan kosong untuk dilengkapi pada tahap penyaringan.';
  ws.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF555555' } };

  const hr = ws.getRow(3);
  COLS.forEach((c, i) => {
    const cell = hr.getCell(i + 1);
    cell.value = c.h;
    const extra = i >= 42;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: extra ? ORANGE : GREEN } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
  });
  hr.height = 36;

  const gmap = new Map(groups.map((g) => [g.kode, g]));
  const sorted = [...subs].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  sorted.forEach((s, i) => {
    const g = gmap.get(s.kodeGrup);
    const row = ws.getRow(4 + i);
    const v: (string | number)[] = new Array(COLS.length).fill('');
    v[0] = i + 1;
    v[1] = levelLabel(s.level);
    v[2] = s.dapil;
    v[3] = g?.provinsi || 'Jawa Timur';
    v[4] = (s.level === 'dprd_kab' ? g?.kabkota : '') || s.kabKotaAsal || '';
    v[5] = s.saluran || g?.saluran || '';
    v[6] = s.namaPengusul;
    v[7] = s.hpPengusul;
    v[10] = s.namaKandidat;
    v[18] = s.alasan || '';
    const x = s.extra || {};
    v[8] = x.jabatanPengusul || '';
    v[9] = x.alasanPengusulan || '';
    v[11] = x.namaPanggilan || '';
    v[13] = x.statusNikah || '';
    v[14] = x.alamatKtp || '';
    v[15] = x.domisili === 'Sama dengan alamat KTP' ? x.domisili : x.alamatDomisili || x.domisili || '';
    v[16] = x.asn || '';
    v[17] = x.jenjang || '';
    v[20] = x.nik || '';
    v[23] = x.email || '';
    v[25] = x.pekerjaan || '';
    v[26] = x.wajibMundur || '';
    v[27] = x.statusAnggota || '';
    v[28] = x.anggotaSejak ? Number(x.anggotaSejak) : '';
    v[29] = x.aktifUpa || '';
    v[30] = x.jabatanStruktur || '';
    v[31] = x.pembimbingUpa || '';
    v[32] = x.hpPembimbing || '';
    v[33] = x.bersediaUpa === 'Ya' ? 'Ya' : '';
    v[34] = riwayatText(x.riwayat || '');
    DOK.forEach((d, i) => (v[35 + i] = x[d.key] === 'Ya' ? '✓' : ''));
    v[41] = x.catatan || '';
    v[12] = s.jenisKelamin;
    v[19] = s.usia ? Number(s.usia) : '';
    v[21] = [x.tempatLahir, fmtTanggal(s.tanggalLahir)].filter(Boolean).join(', ');
    v[22] = s.hpKandidat;
    v[24] = s.pendidikan;
    v[42] = s.kodeGrup;
    v[43] = g?.nama || '';
    v[44] = s.kabKotaAsal;
    v[45] = s.kecamatanAsal;
    v[46] = wib(s.createdAt);
    v[47] = s.juruInput || '';
    v.forEach((val, c) => {
      const cell = row.getCell(c + 1);
      cell.value = val as any;
      cell.alignment = { vertical: 'top', wrapText: true };
      cell.border = {
        top: { style: 'hair' },
        bottom: { style: 'hair' },
        left: { style: 'hair' },
        right: { style: 'hair' },
      };
      // HP disimpan sebagai teks agar angka 0 di depan tidak hilang
      if (c === 7 || c === 22) cell.numFmt = '@';
    });
  });
  ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + Math.max(sorted.length, 1), column: COLS.length } };

  return Buffer.from(await wb.xlsx.writeBuffer());
}
