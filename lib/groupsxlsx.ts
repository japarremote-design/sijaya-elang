import ExcelJS from 'exceljs';
import { SALURAN } from './constants';
import type { Group } from './types';
import { clean, normKode } from './util';

const HEAD = ['Kode Grup *', 'Nama Grup', 'Saluran', 'Kabupaten/Kota', 'Provinsi', 'Status', 'Keterangan'];
const GREEN = 'FF1D4A38';

export async function buildGroupTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SIJAYA ELANG';
  const ws = wb.addWorksheet('Kode Grup', { views: [{ state: 'frozen', ySplit: 4 }] });
  ws.columns = [{ width: 18 }, { width: 38 }, { width: 24 }, { width: 26 }, { width: 18 }, { width: 12 }, { width: 34 }];

  ws.mergeCells('A1:G1');
  ws.getCell('A1').value = 'SIJAYA ELANG — Template Kode Grup';
  ws.getCell('A1').font = { bold: true, size: 14, color: { argb: GREEN } };
  ws.mergeCells('A2:G2');
  ws.getCell('A2').value =
    'Isi mulai baris 5. Satu baris = satu grup/pengusul. Kode Grup harus unik (dibagikan ke pengusul). Baris abu-abu di bawah hanya contoh, boleh dihapus.';
  ws.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF555555' } };
  ws.getCell('A2').alignment = { wrapText: true, vertical: 'top' };
  ws.getRow(2).height = 30;

  const hr = ws.getRow(4);
  HEAD.forEach((h, i) => {
    const c = hr.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    c.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
  });
  hr.height = 24;

  const examples = [
    ['DPD-BKL-01', 'DPD PKS Kabupaten Bangkalan', 'DPD', 'Kabupaten Bangkalan', 'Jawa Timur', 'Aktif', 'Contoh'],
    ['DPC-TJB-02', 'DPC PKS Tanjungbumi', 'DPC', 'Kabupaten Bangkalan', 'Jawa Timur', 'Aktif', 'Contoh'],
  ];
  examples.forEach((r, i) => {
    const row = ws.getRow(5 + i);
    r.forEach((v, j) => {
      const c = row.getCell(j + 1);
      c.value = v;
      c.font = { color: { argb: 'FF888888' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };
    });
  });

  // area isian (baris 7-506) dengan daftar pilihan
  for (let r = 5; r <= 506; r++) {
    ws.getCell(`A${r}`).numFmt = '@';
    ws.getCell(`C${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`"${SALURAN.join(',')}"`],
    };
    ws.getCell(`F${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Aktif,Nonaktif"'] };
    if (r >= 7) {
      for (let c = 1; c <= 7; c++) {
        ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF9DB' } };
      }
    }
  }

  const info = wb.addWorksheet('Petunjuk');
  info.getColumn(1).width = 110;
  [
    'PETUNJUK',
    '1. Kode Grup: huruf/angka tanpa spasi, mis. DPD-BKL-01. Tidak membedakan huruf besar/kecil.',
    '2. Nama Grup: boleh dikosongkan (otomatis jadi "Grup <kode>"). Nama ini tampil saat pengusul memasukkan kode dan ditulis di dokumen FJ-1/BAJ-1.',
    '3. Saluran: pilih dari daftar (DPD, DPC, DPRa, dan seterusnya). Dipakai untuk mencentang "Saluran pengusul" di FJ-1 dan kolom di BAJ-1.',
    '4. Kabupaten/Kota & Provinsi: dipakai untuk bagian Ringkasan BAJ-1. Provinsi kosong dianggap Jawa Timur.',
    '5. Status: Aktif / Nonaktif. Kode nonaktif tidak bisa dipakai untuk mengirim usulan.',
    '6. Unggah file ini di Dashboard Admin > Kode Grup. Pilih "Gabung" (tambah/perbarui) atau "Ganti semua".',
  ].forEach((t, i) => {
    const c = info.getCell(i + 1, 1);
    c.value = t;
    c.alignment = { wrapText: true, vertical: 'top' };
    if (i === 0) c.font = { bold: true, size: 13, color: { argb: GREEN } };
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export interface ParsedGroups {
  groups: Group[];
  skipped: { row: number; reason: string }[];
}

export async function parseGroupWorkbook(buf: Buffer | ArrayBuffer): Promise<ParsedGroups> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as any);
  const ws = wb.getWorksheet('Kode Grup') || wb.worksheets[0];
  if (!ws) throw new Error('Sheet tidak ditemukan.');

  // cari baris header (yang kolom pertamanya mengandung "kode grup")
  let headerRow = -1;
  ws.eachRow((row, n) => {
    if (headerRow !== -1) return;
    const v = String(cellText(row.getCell(1))).toLowerCase();
    if (v.startsWith('kode grup')) headerRow = n;
  });
  if (headerRow === -1) throw new Error('Baris judul "Kode Grup *" tidak ditemukan. Pakai template dari aplikasi ini.');

  const groups: Group[] = [];
  const skipped: { row: number; reason: string }[] = [];
  const seen = new Set<string>();
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const kode = normKode(cellText(row.getCell(1)));
    const namaRaw = clean(cellText(row.getCell(2)), 120);
    if (!kode && !namaRaw) continue;
    const ket = clean(cellText(row.getCell(7)), 200);
    if (/^contoh$/i.test(ket)) continue; // baris contoh bawaan template
    if (!kode) {
      skipped.push({ row: r, reason: 'Kode Grup kosong' });
      continue;
    }
    if (!/^[A-Z0-9._\-\/]+$/.test(kode)) {
      skipped.push({ row: r, reason: `Kode "${kode}" memuat karakter tidak valid` });
      continue;
    }
    if (seen.has(kode)) {
      skipped.push({ row: r, reason: `Kode ganda di file (${kode})` });
      continue;
    }
    seen.add(kode);
    const nama = namaRaw || `Grup ${kode}`; // nama boleh kosong
    const status = clean(cellText(row.getCell(6)), 20).toLowerCase();
    groups.push({
      kode,
      nama,
      saluran: clean(cellText(row.getCell(3)), 40),
      kabkota: clean(cellText(row.getCell(4)), 80),
      provinsi: clean(cellText(row.getCell(5)), 60) || 'Jawa Timur',
      aktif: status !== 'nonaktif' && status !== 'tidak aktif' && status !== 'tidak',
      keterangan: ket,
    });
  }
  return { groups, skipped };
}

function cellText(c: ExcelJS.Cell): string {
  const v: any = c.value;
  if (v == null) return '';
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((t: any) => t.text).join('');
    if (v.text) return String(v.text);
    if (v.result != null) return String(v.result);
    return '';
  }
  return String(v);
}
