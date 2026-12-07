'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Logo from '@/components/Logo';
import {
  APP_LONG,
  APP_NAME,
  APP_TAGLINE,
  JENIS_KELAMIN,
  KABKOTA_JATIM,
  LEVELS,
  PENDIDIKAN,
  SALURAN,
  type LevelKey,
} from '@/lib/constants';
import { KECAMATAN_JATIM } from '@/lib/kecamatan';

interface LevelState {
  key: LevelKey;
  label: string;
  open: boolean;
  dapil?: string[];
}

const LS = 'sijaya_pengusul';

const blankKandidat = {
  namaKandidat: '',
  jenisKelamin: '',
  tanggalLahir: '',
  usia: '',
  pendidikan: '',
  hpKandidat: '',
  dapil: '',
  alasan: '',
  kabKotaAsal: '',
  kecamatanAsal: '',
};

export default function Page() {
  const [levels, setLevels] = useState<LevelState[] | null>(null);
  const [closedMsg, setClosedMsg] = useState('');
  const [loadErr, setLoadErr] = useState('');
  const [level, setLevel] = useState<LevelKey | ''>('');

  const [pengusul, setPengusul] = useState({ juruInput: '', saluran: '', namaPengusul: '', hpPengusul: '' });
  const [me, setMe] = useState<{ kode: string; nama: string; saluran: string } | null | undefined>(undefined); // undefined = memeriksa sesi
  const [lg, setLg] = useState({ kode: '', sandi: '' });
  const [showPw, setShowPw] = useState(false);
  const [lgErr, setLgErr] = useState('');
  const [lgBusy, setLgBusy] = useState(false);
  const [kand, setKand] = useState({ ...blankKandidat });
  const [website, setWebsite] = useState(''); // honeypot
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ nama: string; count: number } | null>(null);
  const count = useRef(0);
  const top = useRef<HTMLDivElement>(null);
  const namaRef = useRef<HTMLInputElement>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    fetch('/api/public/config', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (!j.ok) throw new Error(j.error || 'Gagal memuat.');
        setLevels(j.levels);
        setClosedMsg(j.closedMessage || '');
        const firstOpen = (j.levels as LevelState[]).find((l) => l.open);
        if (firstOpen) setLevel(firstOpen.key);
      })
      .catch((e) => setLoadErr(e.message || 'Gagal memuat.'));
    try {
      const raw = localStorage.getItem(LS);
      if (raw) {
        const p = JSON.parse(raw);
        setPengusul({ juruInput: p.juruInput || '', saluran: p.saluran || '', namaPengusul: p.namaPengusul || '', hpPengusul: p.hpPengusul || '' });
        if (p.kodeGrup) setLg((s) => ({ ...s, kode: p.kodeGrup }));
      }
    } catch {}
    fetch('/api/public/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        setMe(j.ok ? { kode: j.kode, nama: j.nama, saluran: j.saluran || '' } : null);
        if (j.ok && j.saluran) setPengusul((x) => (x.saluran ? x : { ...x, saluran: j.saluran }));
      })
      .catch(() => setMe(null));
  }, []);

  const cur = levels?.find((l) => l.key === level);
  const dapilList = cur?.dapil || [];
  const levelMeta = LEVELS.find((l) => l.key === level);

  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    setLgErr('');
    if (!lg.kode.trim() || !lg.sandi.trim()) return setLgErr('Isi kode grup dan kata sandi.');
    setLgBusy(true);
    try {
      const r = await fetch('/api/public/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kode: lg.kode, sandi: lg.sandi }),
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || 'Gagal masuk.');
      setMe({ kode: j.kode, nama: j.nama, saluran: j.saluran || '' });
      if (j.saluran) setPengusul((x) => (x.saluran ? x : { ...x, saluran: j.saluran }));
      setLg((x) => ({ ...x, sandi: '' }));
      try {
        const raw = localStorage.getItem(LS);
        const old = raw ? JSON.parse(raw) : {};
        localStorage.setItem(LS, JSON.stringify({ ...old, kodeGrup: j.kode }));
      } catch {}
    } catch (err: any) {
      setLgErr(err.message || 'Gagal masuk.');
    } finally {
      setLgBusy(false);
    }
  }

  async function doLogout() {
    await fetch('/api/public/logout', { method: 'POST' }).catch(() => {});
    setMe(null);
    setDone(null);
    count.current = 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!level) return setError('Pilih tingkat pemilihan dulu.');
    if (!pengusul.namaPengusul.trim()) return setError('Nama pengusul wajib diisi.');
    if (!pengusul.hpPengusul.trim()) return setError('HP pengusul wajib diisi.');
    setSending(true);
    try {
      const r = await fetch('/api/public/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...pengusul, ...kand, level, website }),
      });
      const j = await r.json();
      if (!j.ok) {
        if (r.status === 401) setMe(null);
        throw new Error(j.error || 'Gagal mengirim.');
      }
      try {
        const raw = localStorage.getItem(LS);
        const old = raw ? JSON.parse(raw) : {};
        localStorage.setItem(LS, JSON.stringify({ ...old, ...pengusul }));
      } catch {}
      count.current += 1;
      setDone({ nama: kand.namaKandidat || '(tanpa nama)', count: count.current });
      setKand({ ...blankKandidat });
      setRound((n) => n + 1);
      top.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => namaRef.current?.focus({ preventScroll: true }), 600);
    } catch (err: any) {
      setError(err.message || 'Gagal mengirim.');
    } finally {
      setSending(false);
    }
  }

  const set = (k: keyof typeof blankKandidat) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setKand((s) => ({ ...s, [k]: e.target.value }));

  const allClosed = levels && levels.every((l) => !l.open);

  return (
    <div className="wrap">
      <div ref={top} />
      <header className="brand">
        <Logo />
        <div>
          <h1>{APP_NAME}</h1>
          <p>{APP_TAGLINE}</p>
        </div>
      </header>

      {me === undefined && <p className="hint" style={{ textAlign: 'center' }}>Memuat…</p>}

      {me === null && (
        <form className="card" onSubmit={doLogin} noValidate>
          <h2>Masuk</h2>
          <p className="sub">Gunakan kode grup dan kata sandi yang diberikan koordinator.</p>
          {lgErr && (
            <div className="alert err" role="alert">
              {lgErr}
            </div>
          )}
          <div className="field">
            <label htmlFor="lkode">Kode grup</label>
            <input id="lkode" type="text" autoCapitalize="characters" autoComplete="username" autoCorrect="off" spellCheck={false} value={lg.kode} onChange={(e) => setLg((x) => ({ ...x, kode: e.target.value }))} placeholder="Kode grup" />
          </div>
          <div className="field">
            <label htmlFor="lpw">Kata sandi</label>
            <div className="pwbox">
              <input id="lpw" type={showPw ? 'text' : 'password'} autoCapitalize="characters" autoComplete="current-password" autoCorrect="off" spellCheck={false} value={lg.sandi} onChange={(e) => setLg((x) => ({ ...x, sandi: e.target.value }))} />
              <button type="button" className="btn ghost sm" onClick={() => setShowPw((v) => !v)} aria-pressed={showPw}>
                {showPw ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </div>
          </div>
          <button className="btn block" type="submit" disabled={lgBusy}>
            {lgBusy ? 'Memeriksa…' : 'Masuk'}
          </button>
        </form>
      )}

      {me && (
        <div className="whoami">
          <span>
            Masuk sebagai <b>{me.nama}</b> · {me.kode}
          </span>
          <button type="button" className="btn ghost sm" onClick={doLogout}>
            Keluar
          </button>
        </div>
      )}

      {me && (
      <div className="card">
        <h2>Usulan Bakal Calon Anggota Dewan</h2>
        <p className="sub">{APP_LONG}. Isi data usulan di bawah ini.</p>

        {loadErr && <div className="alert err">{loadErr}</div>}
        {!levels && !loadErr && <p className="hint">Memuat…</p>}

        {levels && (
          <>
            <div className="sect">Tingkat pemilihan</div>
            <div className="levels">
              {levels.map((l) => (
                <button
                  type="button"
                  key={l.key}
                  className={`level ${level === l.key ? 'on' : ''}`}
                  disabled={!l.open}
                  onClick={() => {
                    setLevel(l.key);
                    setError('');
                  }}
                >
                  <b>{l.label}</b>
                  <span className={`pill ${l.open ? 'open' : 'closed'}`}>{l.open ? 'Dibuka' : 'Ditutup'}</span>
                </button>
              ))}
            </div>
            {allClosed && <div className="alert info" style={{ marginTop: 14 }}>{closedMsg}</div>}
          </>
        )}
      </div>
      )}

      {me && levels && cur?.open && (
        <form className="card" onSubmit={submit} noValidate>
          {done && (
            <div className="alert ok" role="status">
              Usulan <b>{done.nama}</b> berhasil dikirim{done.count > 1 ? ` (${done.count} usulan pada sesi ini)` : ''}. Silakan isi usulan lain bila ada;
              data pengusul tetap terisi.
            </div>
          )}
          {error && (
            <div className="alert err" role="alert">
              {error}
            </div>
          )}

          <div className="sect">Juru input</div>
          <div className="field">
            <label htmlFor="ji">Nama juru input (yang mengetik data ini)</label>
            <input id="ji" type="text" autoComplete="name" value={pengusul.juruInput} onChange={(e) => setPengusul((s) => ({ ...s, juruInput: e.target.value }))} />
          </div>

          <div className="sect">Pengusul</div>
          <div className="field">
            <label htmlFor="jl">Jalur pengusul</label>
            <select id="jl" value={pengusul.saluran} onChange={(e) => setPengusul((s) => ({ ...s, saluran: e.target.value }))}>
              <option value="">— pilih jalur —</option>
              {SALURAN.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>
          <div className="grid2">
            <div className="field">
              <label htmlFor="np">
                Nama pengusul <span className="req">*</span>
              </label>
              <input id="np" type="text" autoComplete="name" value={pengusul.namaPengusul} onChange={(e) => setPengusul((s) => ({ ...s, namaPengusul: e.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="hpp">
                HP pengusul <span className="req">*</span>
              </label>
              <input id="hpp" type="tel" inputMode="tel" autoComplete="tel" value={pengusul.hpPengusul} onChange={(e) => setPengusul((s) => ({ ...s, hpPengusul: e.target.value }))} placeholder="08xxxxxxxxxx" />
            </div>
          </div>

          <div className="sect">Kandidat · {cur.label}</div>
          <div className="field">
            <label htmlFor="nk">Nama kandidat</label>
            <input id="nk" ref={namaRef} type="text" value={kand.namaKandidat} onChange={set('namaKandidat')} />
          </div>

          <div className="field">
            <span className="lab">Jenis kelamin</span>
            <div className="radios">
              {JENIS_KELAMIN.map((j) => (
                <label key={j} className={`radio ${kand.jenisKelamin === j ? 'on' : ''}`}>
                  <input type="radio" name="jk" checked={kand.jenisKelamin === j} onChange={() => setKand((s) => ({ ...s, jenisKelamin: j }))} />
                  {j}
                </label>
              ))}
            </div>
          </div>

          <div className="grid2">
            <div className="field">
              <label htmlFor="tl">Tanggal lahir</label>
              <input id="tl" type="date" max={new Date().toISOString().slice(0, 10)} value={kand.tanggalLahir} onChange={set('tanggalLahir')} />
            </div>
            <div className="field">
              <label htmlFor="us">atau Usia (tahun)</label>
              <input id="us" type="number" inputMode="numeric" min={15} max={110} value={kand.tanggalLahir ? '' : kand.usia} disabled={!!kand.tanggalLahir} onChange={set('usia')} placeholder={kand.tanggalLahir ? 'dihitung dari tanggal lahir' : 'Bila tanggal lahir tidak diketahui'} />
            </div>
          </div>

          <div className="grid2">
            <div className="field">
              <label htmlFor="pd">Pendidikan terakhir</label>
              <select id="pd" value={kand.pendidikan} onChange={set('pendidikan')}>
                <option value="">— pilih —</option>
                {PENDIDIKAN.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="hpk">HP kandidat</label>
              <input id="hpk" type="tel" inputMode="tel" value={kand.hpKandidat} onChange={set('hpKandidat')} placeholder="08xxxxxxxxxx" />
            </div>
          </div>

          <div className="field">
            <label>Level pemilihan</label>
            <input type="text" readOnly value={cur.label} />
          </div>
          <div className="field">
            <label htmlFor="dp">Dapil</label>
            <Pick key={`dp-${level}-${round}`} id="dp" options={dapilList} allowOther={false} value={kand.dapil} onChange={(v) => setKand((s) => ({ ...s, dapil: v }))} placeholder={levelMeta?.dapilHint} />
          </div>
          <div className="grid2">
            <div className="field">
              <label htmlFor="kk">Kabupaten/kota asal kandidat</label>
              <Pick key={`kk-${round}`} id="kk" options={KABKOTA_JATIM} value={kand.kabKotaAsal} onChange={(v) => setKand((s) => ({ ...s, kabKotaAsal: v, kecamatanAsal: v === s.kabKotaAsal ? s.kecamatanAsal : '' }))} otherLabel="Lainnya (luar Jawa Timur)" placeholder="Ketik nama kabupaten/kota" />
            </div>
            <div className="field">
              <label htmlFor="kc">Kecamatan asal kandidat</label>
              <Pick key={`kc-${kand.kabKotaAsal}-${round}`} id="kc" options={KECAMATAN_JATIM[kand.kabKotaAsal] || []} value={kand.kecamatanAsal} onChange={(v) => setKand((s) => ({ ...s, kecamatanAsal: v }))} placeholder={kand.kabKotaAsal ? 'Ketik nama kecamatan' : 'Pilih kabupaten/kota dulu'} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="al">Alasan diusulkan</label>
            <textarea id="al" rows={3} maxLength={600} value={kand.alasan} onChange={(e) => setKand((s) => ({ ...s, alasan: e.target.value }))} placeholder="Jelaskan singkat mengapa kandidat ini diusulkan" style={{ width: '100%' }} />
          </div>

          <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />

          <p className="hint" style={{ marginBottom: 14 }}>
            Wajib diisi: <b>Nama pengusul</b>, <b>Kode grup</b>, dan <b>HP pengusul</b>. Data lain boleh dilengkapi menyusul.
          </p>
          <div className="stickybar">
            <button className="btn block" type="submit" disabled={sending}>
              {sending ? 'Mengirim…' : 'Kirim usulan'}
            </button>
          </div>
        </form>
      )}

      {levels && level && cur && !cur.open && !allClosed && (
        <div className="card">
          <div className="alert info" style={{ margin: 0 }}>
            {closedMsg}
          </div>
        </div>
      )}

      <p className="footer">
        {APP_NAME} · {APP_TAGLINE}
      </p>
    </div>
  );
}

/** Pilihan dari daftar; bila tidak ada di daftar, pilih "Lainnya" lalu ketik. Tanpa daftar = kolom ketik biasa. */
function Pick({
  id,
  options,
  value,
  onChange,
  otherLabel = 'Lainnya (ketik sendiri)',
  allowOther = true,
  placeholder,
}: {
  id: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  otherLabel?: string;
  allowOther?: boolean;
  placeholder?: string;
}) {
  const [other, setOther] = useState(false);
  if (!options.length) {
    return <input id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
  }
  const showText = allowOther && (other || (value !== '' && !options.includes(value)));
  return (
    <>
      <select
        id={id}
        value={showText ? '__other__' : value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === '__other__') {
            setOther(true);
            onChange('');
          } else {
            setOther(false);
            onChange(v);
          }
        }}
      >
        <option value="">— pilih —</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        {allowOther && <option value="__other__">{otherLabel}</option>}
      </select>
      {showText && <input type="text" autoFocus value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ marginTop: 8 }} />}
    </>
  );
}
