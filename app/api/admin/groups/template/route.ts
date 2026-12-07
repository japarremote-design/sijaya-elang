import { NextRequest } from 'next/server';
import { buildGroupTemplate } from '@/lib/groupsxlsx';
import { guard } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  const buf = await buildGroupTemplate();
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="Template_Kode_Grup_SIJAYA_ELANG.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}
