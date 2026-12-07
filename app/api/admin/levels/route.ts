import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { json, fail, guard, clean } from '@/lib/util';
import { LEVELS, LevelKey } from '@/lib/constants';
import { FIELDS } from '@/lib/fields';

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
    const out = await mutateData('pengaturan: level/dapil/kolom wajib', (d) => {
      if (b.level) {
        const k = clean(b.level, 20) as LevelKey;
        if (!LEVELS.some((l) => l.key === k)) throw new Error('Level tidak dikenal.');
        d.settings.levels[k].open = !!b.open;
      }
      if (b.requiredMap && typeof b.requiredMap === 'object') {
        for (const f of FIELDS) if (typeof b.requiredMap[f.key] === 'boolean') d.settings.required[f.key] = b.requiredMap[f.key];
        d.settings.requiredSet = true;
      }
      if (b.dapilLevel) {
        const k = clean(b.dapilLevel, 20) as LevelKey;
        if (!LEVELS.some((l) => l.key === k)) throw new Error('Level tidak dikenal.');
        const raw: string[] = Array.isArray(b.dapilList) ? b.dapilList : String(b.dapilList || '').split(/\r?\n/);
        const seen = new Set<string>();
        const list: string[] = [];
        for (const x of raw) {
          const v = clean(String(x), 80);
          if (v && !seen.has(v.toLowerCase())) {
            seen.add(v.toLowerCase());
            list.push(v);
          }
        }
        d.settings.dapil[k] = list.slice(0, 200);
      }
      if (typeof b.closedMessage === 'string') d.settings.closedMessage = clean(b.closedMessage, 300) || d.settings.closedMessage;
      return d.settings;
    });
    return json({ ok: true, settings: out });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}
