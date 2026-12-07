import { NextRequest } from 'next/server';
import { readData, backendName } from '@/lib/store';
import { json, fail, guard } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  try {
    const d = await readData({ fresh: true });
    return json({ ok: true, backend: backendName(), data: d });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membaca data.', 500);
  }
}
