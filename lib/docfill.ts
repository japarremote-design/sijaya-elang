import JSZip from 'jszip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { FJ1_B64, BAJ1_B64 } from './templates';
import { LEVELS, levelShort } from './constants';
import type { Group, Submission } from './types';
import { BULAN, HARI, fmtTanggal } from './util';
import { DOK, parseRiwayat } from './fields';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

type El = any;

const kids = (n: El, name: string): El[] => {
  const out: El[] = [];
  for (let c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.localName === name && c.namespaceURI === W) out.push(c);
  return out;
};
const desc = (n: El, name: string): El[] => Array.from(n.getElementsByTagNameNS(W, name));
const nextEl = (n: El): El | null => {
  for (let c = n.nextSibling; c; c = c.nextSibling) if (c.nodeType === 1) return c;
  return null;
};
const textOfNode = (n: El) => desc(n, 't').map((t) => t.textContent || '').join('');

/** Teks paragraf milik sel itu sendiri (tidak termasuk tabel bersarang). */
const ownText = (tc: El) =>
  kids(tc, 'p')
    .map((p) => textOfNode(p))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

function findLabelCell(doc: El, label: string): El | null {
  const want = label.replace(/\s+/g, ' ').trim();
  for (const tc of desc(doc, 'tc')) {
    if (ownText(tc) === want) return tc;
  }
  return null;
}

function findLabelCellStartsWith(doc: El, prefix: string): El | null {
  const want = prefix.replace(/\s+/g, ' ').trim();
  for (const tc of desc(doc, 'tc')) if (ownText(tc).startsWith(want)) return tc;
  return null;
}

/** Centang kotak mandiri (di luar sel nilai) yang teks di sampingnya diawali `text`. */
function checkFree(doc: El, text: string) {
  for (const sdt of desc(doc, 'sdt')) {
    let n = sdt.nextSibling;
    while (n && n.nodeType !== 1) n = n.nextSibling;
    const txt = n ? textOfNode(n).trim() : '';
    if (txt && txt.startsWith(text) && sdt.getElementsByTagName('w14:checkbox')[0]) {
      setCheckbox(sdt, true);
      return;
    }
  }
}

function mkRun(doc: El, text: string, sz = 18): El {
  const r = doc.createElementNS(W, 'w:r');
  const rPr = doc.createElementNS(W, 'w:rPr');
  const s = doc.createElementNS(W, 'w:sz');
  s.setAttributeNS(W, 'w:val', String(sz));
  const sc = doc.createElementNS(W, 'w:szCs');
  sc.setAttributeNS(W, 'w:val', String(sz));
  rPr.appendChild(s);
  rPr.appendChild(sc);
  r.appendChild(rPr);
  const t = doc.createElementNS(W, 'w:t');
  t.setAttribute('xml:space', 'preserve');
  t.appendChild(doc.createTextNode(text));
  r.appendChild(t);
  return r;
}

/** Isi sel nilai (sel di sebelah kanan sel label). */
function setValueAfter(doc: El, label: string, value: string, sz = 18) {
  if (!value) return;
  const lab = findLabelCell(doc, label);
  if (!lab) return;
  const val = nextEl(lab);
  if (!val || val.localName !== 'tc') return;
  setCellText(doc, val, value, sz);
}

function setCellText(doc: El, tc: El, value: string, sz = 18) {
  let p = kids(tc, 'p')[0];
  if (!p) {
    p = doc.createElementNS(W, 'w:p');
    tc.appendChild(p);
  }
  for (const r of kids(p, 'r')) p.removeChild(r);
  p.appendChild(mkRun(doc, value, sz));
}

function setCheckbox(sdt: El, checked: boolean) {
  const cb = sdt.getElementsByTagName('w14:checkbox')[0];
  if (!cb) return;
  const c = cb.getElementsByTagName('w14:checked')[0];
  if (c) c.setAttribute('w14:val', checked ? '1' : '0');
  const t = desc(sdt, 't')[0];
  if (t) t.textContent = checked ? '☒' : '☐';
}

/** Centang kotak berlabel `option` di dalam sel nilai milik `label`. */
function checkOption(doc: El, label: string, option: string) {
  if (!option) return;
  const lab = findLabelCell(doc, label);
  if (!lab) return;
  const val = nextEl(lab);
  if (!val) return;
  for (const sdt of desc(val, 'sdt')) {
    // label opsi = teks run tepat setelah sdt
    let n = sdt.nextSibling;
    while (n && n.nodeType !== 1) n = n.nextSibling;
    const txt = n ? textOfNode(n).trim() : '';
    if (txt === option) {
      setCheckbox(sdt, true);
      return;
    }
  }
}

async function loadDocx(b64: string) {
  const zip = await JSZip.loadAsync(Buffer.from(b64, 'base64'));
  const xml = await zip.file('word/document.xml')!.async('string');
  const doc: El = new DOMParser().parseFromString(xml, 'text/xml');
  return { zip, doc };
}

async function saveDocx(zip: JSZip, doc: El): Promise<Buffer> {
  zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

const fjLevel = (k: string) => LEVELS.find((l) => l.key === k)?.fjLabel ?? '';

// ───────────────────────────── FJ-1 ─────────────────────────────

export async function buildFJ1(s: Submission, g?: Group): Promise<Buffer> {
  const { zip, doc } = await loadDocx(FJ1_B64);

  // A. Data usulan dan pengusul
  checkOption(doc, 'Tingkat pencalonan *', fjLevel(s.level));
  setValueAfter(doc, 'Daerah pemilihan (dapil) *', s.dapil);
  setValueAfter(doc, 'Provinsi', g?.provinsi || 'Jawa Timur');
  const kabForm = (s.level === 'dprd_kab' ? g?.kabkota : '') || s.kabKotaAsal || '';
  setValueAfter(doc, 'Kabupaten/kota (bila ada)', kabForm);
  const sal = s.saluran || g?.saluran;
  if (sal) checkOption(doc, 'Saluran pengusul *', sal);
  setValueAfter(doc, 'Nama lengkap pengusul / lembaga / masyarakat / PIC *', g ? `${s.namaPengusul} (${g.nama})` : s.namaPengusul);
  setValueAfter(doc, 'Nomor telepon pengusul *', s.hpPengusul);

  // B. Profil
  setValueAfter(doc, '1. Nama lengkap (sesuai KTP) *', s.namaKandidat);
  setValueAfter(doc, '9. Alasan diusulkan *', s.alasan || '');
  checkOption(doc, '3. Jenis kelamin *', s.jenisKelamin);
  const asal = [s.kecamatanAsal && `Kec. ${s.kecamatanAsal}`, s.kabKotaAsal].filter(Boolean).join(', ');
  if (asal && !(s.extra && s.extra.alamatKtp)) setValueAfter(doc, '5. Alamat sesuai KTP *', `Asal: ${asal}`);

  const x = s.extra || {};
  // A. tambahan pengusul
  setValueAfter(doc, 'Jabatan pengusul', x.jabatanPengusul || '');
  setValueAfter(doc, 'Alasan pengusulan (ringkas)', x.alasanPengusulan || '');
  // B. tambahan profil
  setValueAfter(doc, '2. Nama panggilan atau yang akrab dikenal *', x.namaPanggilan || '');
  checkOption(doc, '4. Status pernikahan *', x.statusNikah || '');
  if (x.alamatKtp) setValueAfter(doc, '5. Alamat sesuai KTP *', x.alamatKtp);
  if (x.domisili === 'Sama dengan alamat KTP') checkOption(doc, '6. Alamat domisili *', 'Sama dengan alamat KTP');
  else if (x.alamatDomisili) {
    const lab = findLabelCell(doc, '6. Alamat domisili *');
    const val = lab && nextEl(lab);
    const p0 = val && kids(val, 'p')[0];
    if (p0) p0.appendChild(mkRun(doc, ` ${x.alamatDomisili}`, 18));
  }
  checkOption(doc, '7. ASN/PNS atau bukan *', x.asn || '');
  checkOption(doc, '8. Jenjang anggota *', x.jenjang || '');

  // Usia: paragraf "........ tahun" di dalam sel nilai
  if (s.usia) {
    const lab = findLabelCell(doc, '10. Usia *');
    const val = lab && nextEl(lab);
    if (val) {
      for (const t of desc(val, 't')) {
        if (/\.{3,}\s*tahun/.test(t.textContent || '')) t.textContent = `${s.usia} tahun`;
      }
    }
  }

  // C. Identitas
  setValueAfter(doc, 'Tempat dan tanggal lahir', [x.tempatLahir, fmtTanggal(s.tanggalLahir)].filter(Boolean).join(', '));
  setValueAfter(doc, 'NIK (16 digit)', x.nik || '');
  setValueAfter(doc, 'Alamat surel (e-mail)', x.email || '');
  setValueAfter(doc, 'Pekerjaan / instansi', x.pekerjaan || '');
  if (x.wajibMundur) {
    const lab = findLabelCellStartsWith(doc, 'Berstatus ASN, TNI, Polri');
    const val = lab && nextEl(lab);
    if (val)
      for (const sdt of desc(val, 'sdt')) {
        let n = sdt.nextSibling;
        while (n && n.nodeType !== 1) n = n.nextSibling;
        if (n && textOfNode(n).trim() === (x.wajibMundur === 'Ya' ? 'Ya' : 'Tidak')) setCheckbox(sdt, true);
      }
  }
  // D. Keanggotaan dan UPA
  checkOption(doc, 'Status keanggotaan *', x.statusAnggota || '');
  setValueAfter(doc, 'Anggota Partai sejak tahun', x.anggotaSejak || '');
  checkOption(doc, 'Aktif mengikuti UPA', x.aktifUpa || '');
  setValueAfter(doc, 'Jabatan dalam Struktur Partai', x.jabatanStruktur || '');
  setValueAfter(doc, 'Nama pembimbing UPA', x.pembimbingUpa || '');
  setValueAfter(doc, 'Nomor HP pembimbing UPA', x.hpPembimbing || '');
  if (x.bersediaUpa === 'Ya') checkFree(doc, 'Saya menyatakan bersedia mengikuti kegiatan Usroh');
  // E. Riwayat organisasi
  const rw = parseRiwayat(x.riwayat || '');
  if (rw.length) {
    const hdr = findLabelCell(doc, 'Organisasi / lembaga');
    const table = hdr && hdr.parentNode && hdr.parentNode.parentNode;
    if (table) {
      const rows = kids(table, 'tr');
      rw.slice(0, 5).forEach((r, i) => {
        const tr = rows[1 + i];
        if (!tr) return;
        const tcs = kids(tr, 'tc');
        const put = (tc: El, v: string) => {
          if (!tc || !v) return;
          const p = kids(tc, 'p')[0];
          if (p) p.appendChild(mkRun(doc, v, 18));
        };
        put(tcs[1], r.org);
        put(tcs[2], r.jabatan);
        put(tcs[3], r.periode);
      });
    }
  }
  // F. Kelengkapan dokumen
  for (const d of DOK) if (x[d.key] === 'Ya') checkFree(doc, d.docx);
  setValueAfter(doc, 'Nomor HP / WhatsApp *', s.hpKandidat);
  checkOption(doc, 'Pendidikan terakhir', s.pendidikan);

  return saveDocx(zip, doc);
}

// ───────────────────────────── BAJ-1 ─────────────────────────────

export interface BajOptions {
  levelKey: string;
  tempat?: string;
  tanggal?: string; // yyyy-mm-dd
  kabkota?: string; // X: nama DPD kabupaten/kota
  provinsi?: string; // Y
}

export async function buildBAJ1(subs: Submission[], g: Group | undefined, opt: BajOptions): Promise<Buffer> {
  const { zip, doc } = await loadDocx(BAJ1_B64);
  const semuaTingkat = opt.levelKey === '*';
  const lvl = LEVELS.find((l) => l.key === opt.levelKey);
  // semua tingkat: sebut tingkat yang benar-benar ada di daftar, mis. "DPR RI dan DPRD Kabupaten/Kota"
  const ada = LEVELS.filter((l) => subs.some((s) => s.level === l.key)).map((l) => l.fjLabel);
  const lvlName = semuaTingkat ? (ada.length > 1 ? `${ada.slice(0, -1).join(', ')} dan ${ada[ada.length - 1]}` : ada[0] || 'DPRD Kabupaten/Kota') : lvl ? lvl.fjLabel : 'DPRD Kabupaten/Kota';
  const kabkota = opt.kabkota || g?.kabkota || '';
  const provinsi = opt.provinsi || g?.provinsi || 'Jawa Timur';
  const dapilSet = new Set(subs.map((s) => s.dapil.trim()).filter(Boolean));

  // tanggal
  let hari = '',
    tgl = '',
    bulan = '',
    tahun = '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(opt.tanggal || '');
  if (m) {
    const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    hari = HARI[dt.getUTCDay()];
    tgl = String(+m[3]);
    bulan = BULAN[+m[2] - 1];
    tahun = m[1];
  }

  const tNodes: El[] = desc(doc, 't');
  for (const t of tNodes) {
    let s: string = t.textContent || '';
    const orig = s;

    // DPD = Dewan Pengurus Daerah
    if (s.includes('Dewan Pimpinan Daerah')) s = s.split('Dewan Pimpinan Daerah').join('Dewan Pengurus Daerah');
    if (s.includes('DEWAN PIMPINAN DAERAH')) s = s.split('DEWAN PIMPINAN DAERAH').join('DEWAN PENGURUS DAERAH');

    // judul/sub-judul/isi: ganti jenis dewan
    if (s.includes('DPRD Kabupaten/Kota')) s = s.split('DPRD Kabupaten/Kota').join(lvlName);

    // paragraf pembuka: isi titik-titik berurutan
    if (s.startsWith('Pada hari ')) {
      const vals = [hari, tgl, bulan, tahun, opt.tempat || '', kabkota, provinsi];
      let i = 0;
      s = s.replace(/\.{3,}/g, (dots) => {
        const v = vals[i++];
        return v ? v : dots;
      });
    }

    // baris penutup: "....., ...... .......... ......" (tempat, tanggal)
    if (/^\.{5,},\s*\.{3,}\s+\.{3,}\s+\.{3,}$/.test(s.trim())) {
      if (opt.tempat || m) {
        s = `${opt.tempat || '............................'}, ${m ? `${tgl} ${bulan} ${tahun}` : '...... .......... ......'}`;
      }
    }

    if (s.startsWith('DEWAN PENGURUS DAERAH PKS') && /\.{3,}/.test(s) && kabkota) {
      s = s.replace(/\.{3,}/, kabkota.toUpperCase());
    }

    if (s !== orig) {
      t.textContent = s;
      t.setAttribute('xml:space', 'preserve');
    }
  }

  // A. Ringkasan
  setRingkasan(doc, 'Kabupaten/kota', kabkota, 20);
  setRingkasan(doc, 'Provinsi', provinsi, 20);
  setRingkasan(doc, 'Jumlah daerah pemilihan (dapil)', dapilSet.size ? String(dapilSet.size) : '', 20);
  setRingkasan(doc, 'Jumlah BCAD yang diusulkan', subs.length ? String(subs.length) : '', 20);

  // B. Daftar BCAD
  fillDaftar(doc, subs, g, semuaTingkat);

  return saveDocx(zip, doc);
}

function setRingkasan(doc: El, label: string, value: string, sz: number) {
  if (!value) return;
  const lab = findLabelCell(doc, label);
  if (!lab) return;
  const val = nextEl(lab);
  if (!val) return;
  setCellText(doc, val, value, sz);
}

function fillDaftar(doc: El, subs: Submission[], g?: Group, tampilTingkat = false) {
  // cari tabel yang header-nya "Nama lengkap BCAD"
  const tbls: El[] = desc(doc, 'tbl');
  const tbl = tbls.find((t) => textOfNode(t).includes('Nama lengkap BCAD'));
  if (!tbl) return;
  const rows = kids(tbl, 'tr');
  const header = rows[0];
  const dataRows = rows.slice(1);
  if (!dataRows.length) return;

  // tambah baris bila usulan lebih dari 10 (salin baris terakhir)
  while (dataRows.length < subs.length) {
    const clone = dataRows[dataRows.length - 1].cloneNode(true);
    tbl.appendChild(clone);
    dataRows.push(clone);
  }
  void header;

  const urut = (k: string) => LEVELS.findIndex((l) => l.key === k);
  const sorted = [...subs].sort((a, b) => (tampilTingkat ? urut(a.level) - urut(b.level) : 0) || a.dapil.localeCompare(b.dapil, 'id') || a.namaKandidat.localeCompare(b.namaKandidat, 'id'));
  dataRows.forEach((row, i) => {
    const cells = kids(row, 'tc');
    const s = sorted[i];
    // no
    setCellText(doc, cells[0], String(i + 1), 18);
    const cellP = (c: El, text: string) => {
      if (!c) return;
      const p = kids(c, 'p')[0];
      if (p) for (const r of kids(p, 'r')) p.removeChild(r);
      if (text) (p || c).appendChild(mkRun(doc, text, 18));
    };
    if (s) {
      cellP(cells[1], s.namaKandidat);
      cellP(cells[2], s.dapil);
      cellP(cells[3], s.saluran || g?.saluran || '');
      const ket = [tampilTingkat && levelShort(s.level), s.kecamatanAsal && `Kec. ${s.kecamatanAsal}`, s.kabKotaAsal].filter(Boolean).join(', ');
      cellP(cells[4], ket);
    } else {
      for (let k = 1; k < cells.length; k++) cellP(cells[k], '');
      if (i >= 10) setCellText(doc, cells[0], String(i + 1), 18);
    }
  });
}
