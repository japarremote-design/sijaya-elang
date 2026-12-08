import { NextRequest } from 'next/server';
import { readData } from '@/lib/store';
import { buildBAJ1 } from '@/lib/docfill';
import { LEVELS } from '@/lib/constants';
import { fail, guard, normKode, clean, attach, fileSafe } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// ?kode=... (* = semua grup)&level=... (* = semua tingkat)&tempat=...&tanggal=yyyy-mm-dd
export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g) return g;
  const q = req.nextUrl.searchParams;
  const kodeRaw = q.get('kode') || '';
  const semua = !kodeRaw || kodeRaw === '*';
  const kode = semua ? '' : normKode(kodeRaw);
  const levelRaw = q.get('level') || '*';
  const level = LEVELS.some((l) => l.key === levelRaw) ? levelRaw : '*'; // '*' = semua tingkat
  try {
    const d = await readData({ fresh: true });
    const grp = kode ? d.groups.find((x) => x.kode === kode) : undefined;
    if (kode && !grp) return fail('Kode grup tidak ditemukan.', 404);
    const subs = d.submissions.filter((s) => !s.deletedAt && (!kode || s.kodeGrup === kode) && (level === '*' || s.level === level));
    if (!subs.length) return fail('Tidak ada usulan pada tingkat/grup yang dipilih, jadi tabel BAJ-1 akan kosong. Ganti pilihan Tingkat atau Usulan dari.', 404);
    const st = d.settings.baj || { kabkota: '', provinsi: 'Jawa Timur', tempat: '', tanggal: '' };
    // nilai dari pengaturan admin; parameter URL (bila ada) menimpa
    const pick = (k: 'kabkota' | 'provinsi' | 'tempat' | 'tanggal', n: number) => (q.has(k) ? clean(q.get(k) || '', n) : st[k]);
    const kabkota = pick('kabkota', 80) || grp?.kabkota || '';
    const buf = await buildBAJ1(subs, grp, {
      levelKey: level,
      tempat: pick('tempat', 80),
      tanggal: pick('tanggal', 10),
      kabkota,
      provinsi: pick('provinsi', 80) || grp?.provinsi || 'Jawa Timur',
    });
    const nm = fileSafe(kabkota || st.kabkota || grp?.nama || '', 50);
    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': DOCX,
        'Content-Disposition': attach(`${nm ? `DPD ${nm} - ` : ''}BAJ-1 Berita Acara Penjaringan.docx`),
        'Cache-Control': 'no-store',
      },
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal membuat BAJ-1.', 500);
  }
}
