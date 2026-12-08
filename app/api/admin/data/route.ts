import { NextRequest } from 'next/server';
import { readData, backendName } from '@/lib/store';
import { json, fail, guard } from '@/lib/util';
import { passwordOfKode, secretMode, VIEWER_KODE } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  try {
    const d = await readData({ fresh: true });
    const sandi: Record<string, string> = {};
    for (const g of d.groups) sandi[g.kode] = passwordOfKode(g.kode);
    return json({ ok: true, backend: backendName(), data: d, sandi, sandiAman: secretMode(), viewer: { kode: VIEWER_KODE, sandi: passwordOfKode(VIEWER_KODE) } });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membaca data.', 500);
  }
}
