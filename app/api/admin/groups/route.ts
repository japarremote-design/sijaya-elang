import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { parseGroupWorkbook } from '@/lib/groupsxlsx';
import { json, fail, guard, normKode, clean } from '@/lib/util';
import { VIEWER_KODE } from '@/lib/auth';
import type { Group } from '@/lib/types';
import { catat } from '@/lib/log';
import { SALURAN } from '@/lib/constants';

const findSaluran = (v: string) => (SALURAN as readonly string[]).find((s) => s.toLowerCase() === v.trim().toLowerCase());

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
  if (parsed.groups.some((x) => x.kode === VIEWER_KODE)) return fail(`Kode ${VIEWER_KODE} dipakai untuk user khusus (hanya lihat). Ganti kode grup itu.`);
  if (!parsed.groups.length) {
    const why = parsed.skipped.slice(0, 3).map((x) => `baris ${x.row}: ${x.reason}`).join('; ');
    return fail(`Tidak ada kode grup yang valid di berkas ini.${why ? ' ' + why + '.' : ' Isi kode mulai baris 5 di sheet "Kode Grup".'}`);
  }

  try {
    const res = await mutateData(`kode grup: unggah ${parsed.groups.length} (${mode})`, (d) => {
      let added = 0,
        updated = 0;
      const now = new Date().toISOString();
      if (mode === 'replace') {
        // yang tidak ada di berkas dipindah ke Sampah (bukan dihapus)
        const baru = new Set(parsed.groups.map((x) => x.kode));
        for (const x of d.groups) if (!baru.has(x.kode) && !x.deletedAt) { x.deletedAt = now; x.aktif = false; }
        for (const ng of parsed.groups) {
          const i = d.groups.findIndex((x) => x.kode === ng.kode);
          if (i >= 0) { d.groups[i] = ng; updated++; } else { d.groups.push(ng); added++; }
        }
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
      catat(d, 'admin', 'grup.unggah', `${parsed.groups.length} kode`, `mode ${mode}: ${added} baru, ${updated} diperbarui`);
      return { added, updated, total: d.groups.filter((x) => !x.deletedAt).length };
    });
    return json({ ok: true, ...res, skipped: parsed.skipped });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}

// Ubah status / jalur / pulihkan satu kode grup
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
    await mutateData(`kode grup: ${kode} ${typeof b.saluran === 'string' ? 'jalur ' + b.saluran : b.aktif ? 'aktif' : 'nonaktif'}`, (d) => {
      const x = d.groups.find((y) => y.kode === kode);
      if (!x) throw new Error('Kode grup tidak ditemukan.');
      if (b.restore === true) {
        delete x.deletedAt;
        x.aktif = true;
        catat(d, 'admin', 'grup.pulih', kode);
      } else if (x.deletedAt) throw new Error('Kode grup ada di Sampah. Pulihkan dulu.');
      else if (typeof b.saluran === 'string') {
        const sal = b.saluran.trim() ? findSaluran(b.saluran) : '';
        if (sal === undefined) throw new Error('Jalur/saluran tidak dikenal.');
        catat(d, 'admin', 'grup.jalur', kode, `${x.saluran || '(kosong)'} → ${sal || '(kosong)'}`);
        x.saluran = sal;
      } else {
        x.aktif = !!b.aktif;
        catat(d, 'admin', x.aktif ? 'grup.aktif' : 'grup.nonaktif', kode);
      }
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
    await mutateData(`kode grup ke sampah: ${kode}`, (d) => {
      const x = d.groups.find((y) => y.kode === kode);
      if (!x || x.deletedAt) return;
      x.deletedAt = new Date().toISOString();
      x.aktif = false;
      catat(d, 'admin', 'grup.hapus', kode, x.nama);
    });
    return json({ ok: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menghapus.', 500);
  }
}

// Daftar kode grup dari kotak teks (seperti dapil): satu baris satu grup, "KODE", "KODE, Nama grup", atau "KODE, Nama grup, Jalur".
// Isi kotak = daftar lengkap: yang tidak ada di kotak dihapus; data lain (saluran, kab/kota, status) dipertahankan.
export async function PUT(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const lines = String(b?.text || '').split(/\r?\n/);
  const wanted = new Map<string, { nama: string; saluran?: string }>();
  const bad: string[] = [];
  const badSal: string[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const parts = line.split(/\t|,|;|\|/);
    const kode = normKode(parts[0]);
    if (!kode || !/^[A-Z0-9][A-Z0-9_\-./]*$/.test(kode)) {
      bad.push(clean(line, 30));
      continue;
    }
    if (kode === VIEWER_KODE) return fail(`Kode ${VIEWER_KODE} dipakai untuk user khusus (hanya lihat). Ganti kode grup itu.`);
    const nama = clean(parts[1] || '', 120);
    const salRaw = clean(parts[2] || '', 40);
    let saluran: string | undefined;
    if (salRaw) {
      saluran = findSaluran(salRaw);
      if (!saluran) {
        badSal.push(`${kode}: ${salRaw}`);
        continue;
      }
    }
    const prev = wanted.get(kode);
    wanted.set(kode, { nama: nama || prev?.nama || '', saluran: saluran ?? prev?.saluran });
  }
  if (bad.length) return fail(`Kode tidak valid: ${bad.slice(0, 3).join(' | ')}. Pakai huruf/angka tanpa spasi, mis. AB123C.`);
  if (badSal.length) return fail(`Jalur tidak dikenal (${badSal.slice(0, 3).join(' | ')}). Pilihan: ${SALURAN.join(', ')}.`);
  if (wanted.size > 2000) return fail('Maksimal 2000 kode grup.');
  try {
    const res = await mutateData(`kode grup: simpan daftar (${wanted.size})`, (d) => {
      const old = new Map(d.groups.map((x) => [x.kode, x]));
      const now = new Date().toISOString();
      let added = 0,
        removed = 0,
        restored = 0;
      const next: Group[] = [];
      for (const [kode, w] of wanted) {
        const ex = old.get(kode);
        if (ex) {
          const g2: Group = { ...ex, nama: w.nama || ex.nama, saluran: w.saluran ?? ex.saluran };
          if (ex.deletedAt) {
            delete g2.deletedAt;
            g2.aktif = true;
            restored++;
          }
          next.push(g2);
        } else {
          added++;
          next.push({ kode, nama: w.nama || `Grup ${kode}`, saluran: w.saluran || '', kabkota: '', provinsi: 'Jawa Timur', aktif: true });
        }
      }
      // yang tidak ada di daftar dipindah ke Sampah (bukan dihapus)
      for (const [k, ex] of old) {
        if (wanted.has(k)) continue;
        if (ex.deletedAt) next.push(ex);
        else {
          removed++;
          next.push({ ...ex, deletedAt: now, aktif: false });
        }
      }
      d.groups = next;
      catat(d, 'admin', 'grup.daftar', `${wanted.size} kode`, `${added} baru, ${removed} ke sampah, ${restored} dipulihkan`);
      return { added, removed, restored, total: wanted.size };
    });
    return json({ ok: true, ...res });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan.', 500);
  }
}
