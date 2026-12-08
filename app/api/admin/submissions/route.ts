import { NextRequest } from 'next/server';
import { mutateData } from '@/lib/store';
import { json, fail, guard, clean } from '@/lib/util';
import { catat } from '@/lib/log';
import { SALURAN } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const nm = (s: { namaKandidat: string }) => s.namaKandidat || '(tanpa nama)';

// Soft delete: usulan dipindah ke Sampah (bisa dipulihkan), tidak dihapus dari data.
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
    const n = await mutateData(`usulan ke sampah: ${ids.length}`, (d) => {
      const set = new Set(ids);
      const now = new Date().toISOString();
      let c = 0;
      for (const s of d.submissions) {
        if (set.has(s.id) && !s.deletedAt) {
          s.deletedAt = now;
          s.deletedBy = 'admin';
          catat(d, 'admin', 'usulan.hapus', nm(s), `grup ${s.kodeGrup}`);
          c++;
        }
      }
      return c;
    });
    return json({ ok: true, deleted: n });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menghapus.', 500);
  }
}

// Admin: pilihkan dapil (satu/banyak usulan; kosong = hapus dapil) atau pulihkan dari Sampah ({restore:true}).
export async function PATCH(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const ids: string[] = Array.isArray(b?.ids) ? b.ids.map(String) : [];
  if (!ids.length) return fail('Tidak ada usulan yang dipilih.');
  if (b?.restore === true) {
    try {
      const n = await mutateData(`pulihkan usulan: ${ids.length}`, (d) => {
        const set = new Set(ids);
        let c = 0;
        for (const s of d.submissions) {
          if (set.has(s.id) && s.deletedAt) {
            delete s.deletedAt;
            delete s.deletedBy;
            catat(d, 'admin', 'usulan.pulih', nm(s), `grup ${s.kodeGrup}`);
            c++;
          }
        }
        return c;
      });
      return json({ ok: true, restored: n });
    } catch (e: any) {
      return fail(e?.message || 'Gagal memulihkan.', 500);
    }
  }
  if (typeof b?.saluran === 'string') {
    const sal = b.saluran.trim();
    if (sal && !(SALURAN as readonly string[]).includes(sal)) return fail('Jalur tidak dikenal.');
    try {
      const n = await mutateData(`jalur: ${ids.length} usulan`, (d) => {
        const set = new Set(ids);
        let c = 0;
        for (const s of d.submissions) {
          if (set.has(s.id) && !s.deletedAt) {
            const old = s.saluran;
            s.saluran = sal;
            if (ids.length <= 20) catat(d, 'admin', 'usulan.jalur', nm(s), `${old || '(kosong)'} → ${sal || '(kosong)'}`);
            c++;
          }
        }
        if (ids.length > 20) catat(d, 'admin', 'usulan.jalur', `${c} usulan`, `jalur → ${sal || '(kosong)'}`);
        return c;
      });
      return json({ ok: true, updated: n });
    } catch (e: any) {
      return fail(e?.message || 'Gagal menyimpan jalur.', 500);
    }
  }
  const dapil = clean(b?.dapil, 80);
  try {
    const n = await mutateData(`dapil: ${ids.length} usulan`, (d) => {
      const set = new Set(ids);
      let c = 0;
      for (const s of d.submissions) {
        if (set.has(s.id) && !s.deletedAt) {
          const old = s.dapil;
          s.dapil = dapil;
          if (ids.length <= 20) catat(d, 'admin', 'usulan.dapil', nm(s), `${old || '(kosong)'} → ${dapil || '(kosong)'}`);
          c++;
        }
      }
      if (ids.length > 20) catat(d, 'admin', 'usulan.dapil', `${c} usulan`, `dapil → ${dapil || '(kosong)'}`);
      return c;
    });
    return json({ ok: true, updated: n });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan dapil.', 500);
  }
}
