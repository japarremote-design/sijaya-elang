import { readData } from '@/lib/store';
import { json, fail } from '@/lib/util';
import { LEVELS } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const d = await readData();
    return json({
      ok: true,
      closedMessage: d.settings.closedMessage,
      required: d.settings.required,
      saluran: d.settings.saluranAktif,
      levels: LEVELS.map((l) => ({ key: l.key, label: l.label, open: d.settings.levels[l.key].open, dapil: d.settings.dapil[l.key] })),
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membaca konfigurasi.', 500);
  }
}
