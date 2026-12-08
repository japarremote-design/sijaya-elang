'use client';
import { useEffect, useMemo, useState } from 'react';

interface G { kode: string; nama: string; saluran: string; kabkota: string; jumlah: number; terakhir: string }
interface U { id: string; tanggal: string; kandidat: string; tingkat: string; dapil: string; jalur: string; grup: string; namaGrup: string }

const tgl = (iso: string) =>
  iso ? new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

/** Halaman pantau untuk user BKAP: hanya lihat. Tanpa tombol unduh/cetak/ubah; pencetakan diblokir lewat CSS. */
export default function Pantau({ onExpired }: { onExpired: () => void }) {
  const [data, setData] = useState<{ groups: G[]; usulan: U[]; jalur: string[] } | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<'upa' | 'usulan'>('upa');
  const [jalur, setJalur] = useState('');
  const [status, setStatus] = useState<'semua' | 'sudah' | 'belum'>('semua');
  const [q, setQ] = useState('');

  async function load() {
    setErr('');
    try {
      const r = await fetch('/api/public/pantau', { cache: 'no-store' });
      if (r.status === 401) return onExpired();
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || 'Gagal memuat.');
      setData(j);
    } catch (e: any) {
      setErr(e.message || 'Gagal memuat.');
    }
  }
  useEffect(() => {
    document.body.classList.add('viewer-only');
    load();
    return () => document.body.classList.remove('viewer-only');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inJalur = useMemo(() => (data ? data.groups.filter((g) => !jalur || g.saluran === jalur) : []), [data, jalur]);
  const sudah = inJalur.filter((g) => g.jumlah > 0).length;
  const rows = useMemo(() => {
    const k = q.trim().toLowerCase();
    return inJalur.filter((g) => {
      if (status === 'sudah' && !g.jumlah) return false;
      if (status === 'belum' && g.jumlah) return false;
      return !k || `${g.kode} ${g.nama} ${g.kabkota}`.toLowerCase().includes(k);
    });
  }, [inJalur, status, q]);
  const usulan = useMemo(() => {
    const k = q.trim().toLowerCase();
    return (data?.usulan || []).filter((u) => (!jalur || u.jalur === jalur) && (!k || `${u.kandidat} ${u.dapil} ${u.grup} ${u.namaGrup}`.toLowerCase().includes(k)));
  }, [data, jalur, q]);

  if (err) return <div className="card"><p className="hint">{err}</p><button className="btn ghost sm" onClick={load}>Coba lagi</button></div>;
  if (!data) return <p className="hint" style={{ textAlign: 'center' }}>Memuat…</p>;

  return (
    <div className="pantau">
      <div className="stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <div className="stat"><div className="n">{inJalur.length}</div><div className="t">Kode UPA{jalur ? ` (jalur ${jalur})` : ''}</div></div>
        <div className="stat"><div className="n" style={{ color: 'var(--ok)' }}>{sudah}</div><div className="t">Sudah mengirim usulan</div></div>
        <div className="stat"><div className="n" style={{ color: 'var(--bad)' }}>{inJalur.length - sudah}</div><div className="t">Belum mengirim</div></div>
      </div>

      <div className="tabs" role="tablist">
        <button type="button" className={`tab ${tab === 'upa' ? 'on' : ''}`} onClick={() => setTab('upa')}>Status UPA</button>
        <button type="button" className={`tab ${tab === 'usulan' ? 'on' : ''}`} onClick={() => setTab('usulan')}>Daftar usulan ({usulan.length})</button>
      </div>

      <div className="toolbar">
        <select value={jalur} onChange={(e) => setJalur(e.target.value)} aria-label="Jalur">
          <option value="">Semua jalur</option>
          {data.jalur.map((j) => <option key={j} value={j}>{j}</option>)}
        </select>
        {tab === 'upa' && (
          <select value={status} onChange={(e) => setStatus(e.target.value as any)} aria-label="Status">
            <option value="semua">Semua status</option>
            <option value="sudah">Sudah mengirim</option>
            <option value="belum">Belum mengirim</option>
          </select>
        )}
        <input type="search" placeholder="Cari…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn ghost sm" onClick={load}>Muat ulang</button>
      </div>

      <div className="tablewrap">
        {tab === 'upa' ? (
          !rows.length ? (
            <div className="empty">Tidak ada grup pada filter ini.</div>
          ) : (
            <table>
              <thead><tr><th>Kode</th><th>Nama</th><th>Jalur</th><th>Status</th><th>Usulan</th><th>Terakhir</th></tr></thead>
              <tbody>
                {rows.map((g) => (
                  <tr key={g.kode}>
                    <td><b>{g.kode}</b></td>
                    <td>{g.nama}{g.kabkota ? <small>{g.kabkota}</small> : null}</td>
                    <td>{g.saluran || '—'}</td>
                    <td>{g.jumlah ? <span className="tag" style={{ background: 'var(--ok-soft)', color: 'var(--ok)' }}>Sudah</span> : <span className="tag off">Belum</span>}</td>
                    <td>{g.jumlah}</td>
                    <td>{tgl(g.terakhir)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : !usulan.length ? (
          <div className="empty">Belum ada usulan pada filter ini.</div>
        ) : (
          <table>
            <thead><tr><th>Waktu kirim</th><th>Nama kandidat</th><th>Tingkat</th><th>Dapil</th><th>Jalur</th><th>Grup</th></tr></thead>
            <tbody>
              {usulan.map((u) => (
                <tr key={u.id}>
                  <td>{tgl(u.tanggal)}</td>
                  <td><b>{u.kandidat}</b></td>
                  <td>{u.tingkat}</td>
                  <td>{u.dapil || '—'}</td>
                  <td>{u.jalur || '—'}</td>
                  <td>{u.grup}{u.namaGrup ? <small>{u.namaGrup}</small> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="hint" style={{ marginTop: 10 }}>Tampilan hanya-lihat. Data pribadi (NIK, HP, alamat) tidak ditampilkan.</p>
    </div>
  );
}
