import { NextRequest } from 'next/server';
import JSZip from 'jszip';
import { readData } from '@/lib/store';
import { buildFJ1 } from '@/lib/docfill';
import { fail, guard, normKode } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const safe = (s: string) =>
  s
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60) || 'BCAD';

// ?id=...  -> satu berkas .docx ;  ?level=&kode= (tanpa id) -> .zip semua yang cocok
export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  try {
    const d = await readData({ fresh: true });
    const gmap = new Map(d.groups.map((x) => [x.kode, x]));
    const id = req.nextUrl.searchParams.get('id');
    if (id) {
      const s = d.submissions.find((x) => x.id === id && !x.deletedAt);
      if (!s) return fail('Usulan tidak ditemukan.', 404);
      const buf = await buildFJ1(s, gmap.get(s.kodeGrup));
      return new Response(new Uint8Array(buf), {
        headers: {
          'Content-Type': DOCX,
          'Content-Disposition': `attachment; filename="FJ-1 ${safe(s.namaKandidat || 'BCAD')}.docx"`,
          'Cache-Control': 'no-store',
        },
      });
    }
    const level = req.nextUrl.searchParams.get('level') || '';
    const kode = normKode(req.nextUrl.searchParams.get('kode') || '');
    const subs = d.submissions.filter((s) => !s.deletedAt && (!level || s.level === level) && (!kode || s.kodeGrup === kode));
    if (!subs.length) return fail('Tidak ada usulan pada pilihan ini.', 404);
    if (subs.length > 150) return fail('Terlalu banyak sekaligus (maks 150). Persempit dengan filter tingkat/grup.');
    const zip = new JSZip();
    let n = 0;
    for (const s of subs) {
      n++;
      const buf = await buildFJ1(s, gmap.get(s.kodeGrup));
      zip.file(`FJ-1 ${String(n).padStart(3, '0')} ${safe(s.namaKandidat || 'BCAD')}.docx`, buf);
    }
    const out = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    return new Response(new Uint8Array(out), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="FJ-1_${new Date().toISOString().slice(0, 10)}.zip"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membuat FJ-1.', 500);
  }
}
