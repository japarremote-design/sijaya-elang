import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { json, fail, guard } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const ids: string[] = Array.isArray(b?.ids) ? b.ids.map(String) : [];
  if (!ids.length) return fail('Tidak ada usulan yang dipilih.');
  try {
    const n = await mutateData(`hapus ${ids.length} usulan`, (d) => {
      const before = d.submissions.length;
      const set = new Set(ids);
      d.submissions = d.submissions.filter((s) => !set.has(s.id));
      return before - d.submissions.length;
    });
    return json({ ok: true, deleted: n });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menghapus.', 500);
  }
}
