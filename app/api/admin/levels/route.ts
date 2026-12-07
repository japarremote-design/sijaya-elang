import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { json, fail, guard, clean } from '@/lib/util';
import { LEVELS, LevelKey } from '@/lib/constants';
import { FIELDS } from '@/lib/fields';
import { catat } from '@/lib/log';
import { levelLabel } from '@/lib/constants';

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
        catat(d, 'admin', 'pengaturan.level', levelLabel(k), b.open ? 'dibuka' : 'ditutup');
      }
      if (b.baj && typeof b.baj === 'object') {
        const t = (v: any, n: number) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, n);
        const tg = t(b.baj.tanggal, 10);
        d.settings.baj = { kabkota: t(b.baj.kabkota, 80), provinsi: t(b.baj.provinsi, 80), tempat: t(b.baj.tempat, 80), tanggal: /^\d{4}-\d{2}-\d{2}$/.test(tg) ? tg : '' };
        catat(d, 'admin', 'pengaturan.baj', 'Isian BAJ-1', `${d.settings.baj.kabkota || '-'}, ${d.settings.baj.tempat || '-'}, ${d.settings.baj.tanggal || '-'}`);
      }
      if (b.requiredMap && typeof b.requiredMap === 'object') {
        for (const f of FIELDS) if (typeof b.requiredMap[f.key] === 'boolean') d.settings.required[f.key] = b.requiredMap[f.key];
        d.settings.requiredSet = true;
        catat(d, 'admin', 'pengaturan.kolom', 'Kolom wajib', `${FIELDS.filter((f) => d.settings.required[f.key]).length} kolom wajib`);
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
        catat(d, 'admin', 'pengaturan.dapil', levelLabel(k), `${Math.min(list.length, 200)} dapil`);
      }
      if (typeof b.closedMessage === 'string') {
        d.settings.closedMessage = clean(b.closedMessage, 300) || d.settings.closedMessage;
        catat(d, 'admin', 'pengaturan.pesan', 'Pesan ditutup');
      }
      return d.settings;
    });
    return json({ ok: true, settings: out });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}
