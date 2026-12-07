import { NextRequest } from 'next/server';
import { readData } from '@/lib/store';
import { buildBAJ1 } from '@/lib/docfill';
import { fail, guard, normKode, clean } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// ?kode=...&level=...&tempat=...&tanggal=yyyy-mm-dd
export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  const q = req.nextUrl.searchParams;
  const kode = normKode(q.get('kode') || '');
  const level = q.get('level') || 'dprd_kab';
  if (!kode) return fail('Pilih grup terlebih dulu.');
  try {
    const d = await readData({ fresh: true });
    const grp = d.groups.find((x) => x.kode === kode);
    if (!grp) return fail('Kode grup tidak ditemukan.', 404);
    const subs = d.submissions.filter((s) => s.kodeGrup === kode && s.level === level);
    const buf = await buildBAJ1(subs, grp, {
      levelKey: level,
      tempat: clean(q.get('tempat') || '', 80),
      tanggal: clean(q.get('tanggal') || '', 10),
    });
    const nm = (grp.kabkota || grp.nama).replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || kode;
    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': DOCX,
        'Content-Disposition': `attachment; filename="BAJ-1 Berita Acara Penjaringan ${nm}.docx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membuat BAJ-1.', 500);
  }
}
