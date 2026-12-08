import { NextRequest } from 'next/server';
import { readData } from '@/lib/store';
import { json, fail } from '@/lib/util';
import { groupFromReq, isViewer, VIEWER_KODE } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (isViewer(req)) {
    try {
      const d = await readData();
      if (d.settings.viewerAktif === false) return json({ ok: false });
    } catch {}
    return json({ ok: true, kode: VIEWER_KODE, nama: 'BKAP (hanya lihat)', saluran: '', viewer: true });
  }
  const kode = groupFromReq(req);
  if (!kode) return json({ ok: false });
  try {
    const d = await readData();
    const g = d.groups.find((x) => x.kode === kode);
    if (!g || !g.aktif) return json({ ok: false });
    return json({ ok: true, kode: g.kode, nama: g.nama, saluran: g.saluran || '' });
  } catch (e: any) {
    return fail(e?.message || 'Gagal.', 500);
  }
}
