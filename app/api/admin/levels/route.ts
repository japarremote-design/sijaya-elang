import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { json, fail, guard, clean } from '@/lib/util';
import { LEVELS, LevelKey } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  try {
    const out = await mutateData('pengaturan: buka/tutup level', (d) => {
      if (b.level) {
        const k = clean(b.level, 20) as LevelKey;
        if (!LEVELS.some((l) => l.key === k)) throw new Error('Level tidak dikenal.');
        d.settings.levels[k].open = !!b.open;
      }
      if (typeof b.closedMessage === 'string') d.settings.closedMessage = clean(b.closedMessage, 300) || d.settings.closedMessage;
      return d.settings;
    });
    return json({ ok: true, settings: out });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}
