import { NextRequest } from 'next/server';
import JSZip from 'jszip';
import { Readable } from 'stream';
import { readData } from '@/lib/store';
import { buildRekap } from '@/lib/rekap';
import { buildFJ1, buildBAJ1 } from '@/lib/docfill';
import { LEVELS } from '@/lib/constants';
import { fail, guard, normKode, clean, dpdPrefix, attach, fileSafe } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_FJ = 150;

// Paket lengkap dalam satu ZIP: Rekap (.xlsx) + semua FJ-1 (.docx) + BAJ-1 (.docx)
// ?kode=... (* = semua grup)&level=... (* = semua tingkat)&tempat=&tanggal=&kabkota=&provinsi= (menimpa pengaturan BAJ-1)
export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  const q = req.nextUrl.searchParams;
  const kodeRaw = q.get('kode') || '';
  const kode = !kodeRaw || kodeRaw === '*' ? '' : normKode(kodeRaw);
  const levelRaw = q.get('level') || '*';
  const level = LEVELS.some((l) => l.key === levelRaw) ? levelRaw : '*';
  try {
    const d = await readData({ fresh: true });
    const grp = kode ? d.groups.find((x) => x.kode === kode) : undefined;
    if (kode && !grp) return fail('Kode grup tidak ditemukan.', 404);
    const subs = d.submissions.filter((s) => !s.deletedAt && (!kode || s.kodeGrup === kode) && (level === '*' || s.level === level));
    if (!subs.length) return fail('Tidak ada usulan pada tingkat/grup yang dipilih. Ganti pilihan Tingkat atau Usulan dari.', 404);
    if (subs.length > MAX_FJ) return fail(`Terlalu banyak sekaligus (${subs.length} usulan, maks ${MAX_FJ}). Persempit dengan pilihan Tingkat atau Usulan dari.`);

    const st = d.settings.baj || { kabkota: '', provinsi: 'Jawa Timur', tempat: '', tanggal: '' };
    const pick = (k: 'kabkota' | 'provinsi' | 'tempat' | 'tanggal', n: number) => (q.has(k) ? clean(q.get(k) || '', n) : st[k]);
    const kabkota = pick('kabkota', 80) || grp?.kabkota || '';
    const pre = dpdPrefix(d) ? `${dpdPrefix(d)} - ` : '';
    const stamp = new Date().toISOString().slice(0, 10);
    const gmap = new Map(d.groups.map((x) => [x.kode, x]));

    const zip = new JSZip();
    zip.file(`${pre}Rekap Data BCAD ${stamp}.xlsx`, await buildRekap(subs, d.groups));
    const fj = zip.folder('FJ-1')!;
    let n = 0;
    for (const s of subs) {
      n++;
      fj.file(`${pre}FJ-1 ${String(n).padStart(3, '0')} ${fileSafe(s.namaKandidat || 'BCAD', 60) || 'BCAD'}.docx`, await buildFJ1(s, gmap.get(s.kodeGrup)), { compression: 'STORE' });
    }
    const baj = await buildBAJ1(subs, grp, {
      levelKey: level,
      tempat: pick('tempat', 80),
      tanggal: pick('tanggal', 10),
      kabkota,
      provinsi: pick('provinsi', 80) || grp?.provinsi || 'Jawa Timur',
    });
    const nm = fileSafe(kabkota || st.kabkota || grp?.nama || '', 50);
    zip.file(`${nm ? `DPD ${nm} - ` : ''}BAJ-1 Berita Acara Penjaringan.docx`, baj, { compression: 'STORE' });

    // Dialirkan (stream): respons Vercel biasa dibatasi 4,5 MB, respons yang dialirkan tidak.
    const stream = zip.generateNodeStream({ type: 'nodebuffer', streamFiles: true, compression: 'DEFLATE' });
    return new Response(Readable.toWeb(stream as unknown as Readable) as unknown as ReadableStream, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': attach(`${pre}Paket BCAD ${stamp}.zip`),
        'Cache-Control': 'no-store',
      },
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membuat paket.', 500);
  }
}
