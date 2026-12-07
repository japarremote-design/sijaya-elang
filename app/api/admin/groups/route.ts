import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { parseGroupWorkbook } from '@/lib/groupsxlsx';
import { json, fail, guard, normKode } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Unggah template Excel kode grup
export async function POST(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail('Berkas tidak terbaca.');
  }
  const file = form.get('file');
  const mode = String(form.get('mode') || 'merge');
  if (!(file instanceof File)) return fail('Pilih berkas Excel (.xlsx) dulu.');
  if (file.size > 3 * 1024 * 1024) return fail('Ukuran berkas maksimal 3 MB.');

  let parsed;
  try {
    parsed = await parseGroupWorkbook(Buffer.from(await file.arrayBuffer()));
  } catch (e: any) {
    return fail(e?.message || 'Berkas Excel tidak bisa dibaca.');
  }
  if (!parsed.groups.length) {
    const why = parsed.skipped.slice(0, 3).map((x) => `baris ${x.row}: ${x.reason}`).join('; ');
    return fail(`Tidak ada kode grup yang valid di berkas ini.${why ? ' ' + why + '.' : ' Isi kode mulai baris 5 di sheet "Kode Grup".'}`);
  }

  try {
    const res = await mutateData(`kode grup: unggah ${parsed.groups.length} (${mode})`, (d) => {
      let added = 0,
        updated = 0;
      if (mode === 'replace') {
        d.groups = parsed.groups;
        added = parsed.groups.length;
      } else {
        for (const ng of parsed.groups) {
          const i = d.groups.findIndex((x) => x.kode === ng.kode);
          if (i >= 0) {
            d.groups[i] = ng;
            updated++;
          } else {
            d.groups.push(ng);
            added++;
          }
        }
      }
      return { added, updated, total: d.groups.length };
    });
    return json({ ok: true, ...res, skipped: parsed.skipped });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}

// Ubah status / hapus satu kode grup
export async function PATCH(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const kode = normKode(b?.kode);
  if (!kode) return fail('Kode grup tidak ada.');
  try {
    await mutateData(`kode grup: ${kode} ${b.aktif ? 'aktif' : 'nonaktif'}`, (d) => {
      const x = d.groups.find((y) => y.kode === kode);
      if (!x) throw new Error('Kode grup tidak ditemukan.');
      x.aktif = !!b.aktif;
    });
    return json({ ok: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}

export async function DELETE(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const kode = normKode(b?.kode);
  if (!kode) return fail('Kode grup tidak ada.');
  try {
    await mutateData(`kode grup: hapus ${kode}`, (d) => {
      d.groups = d.groups.filter((y) => y.kode !== kode);
    });
    return json({ ok: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menghapus.', 500);
  }
}
