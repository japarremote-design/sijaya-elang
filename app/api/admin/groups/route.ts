import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { parseGroupWorkbook } from '@/lib/groupsxlsx';
import { json, fail, guard, normKode, clean } from '@/lib/util';
import type { Group } from '@/lib/types';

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

// Daftar kode grup dari kotak teks (seperti dapil): satu baris satu grup, "KODE" atau "KODE, Nama grup".
// Isi kotak = daftar lengkap: yang tidak ada di kotak dihapus; data lain (saluran, kab/kota, status) dipertahankan.
export async function PUT(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const lines = String(b?.text || '').split(/\r?\n/);
  const wanted = new Map<string, string>();
  const bad: string[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const parts = line.split(/\t|,|;|\|/);
    const kode = normKode(parts[0]);
    if (!kode || !/^[A-Z0-9][A-Z0-9_\-./]*$/.test(kode)) {
      bad.push(clean(line, 30));
      continue;
    }
    if (!wanted.has(kode) || clean(parts.slice(1).join(' '), 120)) wanted.set(kode, clean(parts.slice(1).join(' '), 120));
  }
  if (bad.length) return fail(`Kode tidak valid: ${bad.slice(0, 3).join(' | ')}. Pakai huruf/angka tanpa spasi, mis. 26D101L.`);
  if (wanted.size > 2000) return fail('Maksimal 2000 kode grup.');
  try {
    const res = await mutateData(`kode grup: simpan daftar (${wanted.size})`, (d) => {
      const old = new Map(d.groups.map((x) => [x.kode, x]));
      let added = 0,
        removed = 0;
      const next: Group[] = [];
      for (const [kode, nama] of wanted) {
        const ex = old.get(kode);
        if (ex) next.push({ ...ex, nama: nama || ex.nama });
        else {
          added++;
          next.push({ kode, nama: nama || `Grup ${kode}`, saluran: '', kabkota: '', provinsi: 'Jawa Timur', aktif: true });
        }
      }
      for (const k of old.keys()) if (!wanted.has(k)) removed++;
      d.groups = next;
      return { added, removed, total: next.length };
    });
    return json({ ok: true, ...res });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}
