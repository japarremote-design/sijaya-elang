import { NextRequest } from 'next/server';
import { readData } from '@/lib/store';
import { buildRekap } from '@/lib/rekap';
import { fail, guard, normKode, dpdPrefix, attach } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  try {
    const d = await readData({ fresh: true });
    const level = req.nextUrl.searchParams.get('level') || '';
    const kode = normKode(req.nextUrl.searchParams.get('kode') || '');
    const subs = d.submissions.filter((s) => !s.deletedAt && (!level || s.level === level) && (!kode || s.kodeGrup === kode));
    const buf = await buildRekap(subs, d.groups);
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': attach(`${dpdPrefix(d) ? dpdPrefix(d) + ' - ' : ''}Rekap Data BCAD ${stamp}.xlsx`),
        'Cache-Control': 'no-store',
      },
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membuat rekap.', 500);
  }
}
