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
import { usePopup } from '@/components/Popup';
import Pantau from '@/components/Pantau';
import { FIELDS, SECTIONS, RIWAYAT_MAX, defaultRequiredMap, type FieldDef } from '@/lib/fields';
import type { Submission } from '@/lib/types';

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
  const [jalurAktif, setJalurAktif] = useState<string[]>([...SALURAN]);
  const [closedMsg, setClosedMsg] = useState('');
  const [loadErr, setLoadErr] = useState('');
  const [level, setLevel] = useState<LevelKey | ''>('');

  const [pengusul, setPengusul] = useState({ juruInput: '', saluran: '', namaPengusul: '', hpPengusul: '' });
  const [me, setMe] = useState<{ kode: string; nama: string; saluran: string; viewer?: boolean } | null | undefined>(undefined); // undefined = memeriksa sesi
  const [lg, setLg] = useState({ kode: '', sandi: '' });
  const [showPw, setShowPw] = useState(false);
  const { notify } = usePopup();
  const [lgErr, setLgErr] = useState('');
  const [lgBusy, setLgBusy] = useState(false);
  const [kand, setKand] = useState({ ...blankKandidat });
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [required, setRequired] = useState<Record<string, boolean>>(defaultRequiredMap());
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({});
  const [website, setWebsite] = useState(''); // honeypot
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ nama: string; count: number } | null>(null);
  const count = useRef(0);
  const top = useRef<HTMLDivElement>(null);
  const namaRef = useRef<HTMLInputElement>(null);
  const [round, setRound] = useState(0);
  const [attempted, setAttempted] = useState(false); // sudah pernah menekan Kirim dengan kolom wajib kosong
  useEffect(() => setAttempted(false), [round]);
  const [view, setView] = useState<'form' | 'list'>('form');
  const [mine, setMine] = useState<Submission[] | null>(null);
  const [mineErr, setMineErr] = useState('');

  // Semua pemberitahuan tampil sebagai pop-up
  useEffect(() => {
    if (lgErr) notify(lgErr, 'err', 'Gagal masuk');
  }, [lgErr, notify]);
  useEffect(() => {
    if (error) notify(error, 'err');
  }, [error, notify]);
  useEffect(() => {
    if (mineErr) notify(mineErr, 'err');
  }, [mineErr, notify]);
  useEffect(() => {
    if (!done) return;
    if (done.count === -1) notify(`Usulan ${done.nama} berhasil diperbarui.`, 'ok');
    else if (done.count > 0) notify(`Usulan ${done.nama} berhasil dikirim${done.count > 1 ? ` (${done.count} usulan pada sesi ini)` : ''}. Silakan isi usulan lain bila ada; data pengusul tetap terisi.`, 'ok');
  }, [done, notify]);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/public/config', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (!j.ok) throw new Error(j.error || 'Gagal memuat.');
        setLevels(j.levels);
        setClosedMsg(j.closedMessage || '');
        if (Array.isArray(j.saluran) && j.saluran.length) setJalurAktif(j.saluran);
        if (j.required) setRequired({ ...defaultRequiredMap(), ...j.required });
        const firstOpen = (j.levels as LevelState[]).find((l) => l.open);
        if (firstOpen) setLevel(firstOpen.key);
      })
      .catch((e) => setLoadErr(e.message || 'Gagal memuat.'));
    try {
      const raw = localStorage.getItem(LS);
      if (raw) {
        const p = JSON.parse(raw);
        if (p.kodeGrup) setLg((s) => ({ ...s, kode: p.kodeGrup }));
      }
    } catch {}
    fetch('/api/public/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        setMe(j.ok ? { kode: j.kode, nama: j.nama, saluran: j.saluran || '', viewer: !!j.viewer } : null);
        if (j.ok && !j.viewer) applyDefaults(j.kode, j.saluran || '');
      })
      .catch(() => setMe(null));
  }, []);

  const cur = levels?.find((l) => l.key === level);
  const dapilList = cur?.dapil || [];
  const levelMeta = LEVELS.find((l) => l.key === level);

  // jalur bawaan yang sudah tidak aktif dikosongkan supaya pengusul memilih jalur yang aktif
  useEffect(() => {
    if (!editing && pengusul.saluran && !jalurAktif.includes(pengusul.saluran)) setPengusul((s) => ({ ...s, saluran: '' }));
  }, [jalurAktif, pengusul.saluran, editing]);

  /** Isian awal otomatis: jalur = UPA (atau jalur bawaan grup), nama pengusul = kode grup. Data perangkat yang sama dipakai bila grupnya sama. */
  function applyDefaults(kode: string, saluranGrup: string) {
    let p: any = {};
    try {
      const raw = localStorage.getItem(LS);
      if (raw) p = JSON.parse(raw);
    } catch {}
    const same = p.kodeGrup === kode;
    setPengusul({
      juruInput: same ? p.juruInput || '' : '',
      saluran: (same && p.saluran) || saluranGrup || 'UPA',
      namaPengusul: (same && p.namaPengusul) || kode,
      hpPengusul: same ? p.hpPengusul || '' : '',
    });
  }

  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    setLgErr('');
    if (!lg.kode.trim() || !lg.sandi.trim()) return setLgErr('Isi user dan kata sandi.');
    setLgBusy(true);
    try {
      const r = await fetch('/api/public/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kode: lg.kode, sandi: lg.sandi }),
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || 'Gagal masuk.');
      setMe({ kode: j.kode, nama: j.nama, saluran: j.saluran || '', viewer: !!j.viewer });
      if (!j.viewer) applyDefaults(j.kode, j.saluran || '');
      setLg((x) => ({ ...x, sandi: '' }));
      if (!j.viewer) try {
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
    setMine(null);
    setEditing(null);
    setView('form');
    count.current = 0;
  }

  async function loadMine() {
    setMineErr('');
    try {
      const r = await fetch('/api/public/usulan', { cache: 'no-store' });
      const j = await r.json();
      if (!j.ok) {
        if (r.status === 401) setMe(null);
        throw new Error(j.error || 'Gagal memuat usulan.');
      }
      setMine(j.items);
    } catch (err: any) {
      setMineErr(err.message || 'Gagal memuat usulan.');
    }
  }

  function startEdit(s: Submission) {
    setEditing(s.id);
    setLevel(s.level);
    setPengusul({ juruInput: s.juruInput || '', saluran: s.saluran || '', namaPengusul: s.namaPengusul, hpPengusul: s.hpPengusul });
    setKand({
      namaKandidat: s.namaKandidat,
      jenisKelamin: s.jenisKelamin,
      tanggalLahir: s.tanggalLahir,
      usia: s.usia,
      pendidikan: s.pendidikan,
      hpKandidat: s.hpKandidat,
      dapil: s.dapil,
      alasan: s.alasan || '',
      kabKotaAsal: s.kabKotaAsal,
      kecamatanAsal: s.kecamatanAsal,
    });
    setExtra({ ...(s.extra || {}) });
    setRound((n) => n + 1);
    setError('');
    setDone(null);
    setView('form');
    setTimeout(() => top.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  }

  function cancelEdit() {
    setEditing(null);
    setKand({ ...blankKandidat });
    setExtra({});
    setRound((n) => n + 1);
    setError('');
    setView('list');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!level) return setError('Pilih tingkat pemilihan dulu.');
    const miss = FIELDS.filter((f) => needs(f) && !valueOf(f.key).trim());
    if (miss.length) {
      setAttempted(true);
      setOpenSec((o) => {
        const n = { ...o };
        for (const f of miss) n[f.section] = true;
        return n;
      });
      const nama = miss.slice(0, 4).map((f) => f.label).join(', ');
      setError(`${miss.length} kolom wajib belum diisi (ditandai merah): ${nama}${miss.length > 4 ? ', …' : ''}.`);
      const first = miss[0].key;
      setTimeout(() => {
        const w = document.getElementById(`wrap-${first}`);
        w?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        (w?.querySelector('input:not([type=radio]):not([type=checkbox]),select,textarea') as HTMLElement | null)?.focus({ preventScroll: true });
      }, 120);
      return;
    }
    setSending(true);
    try {
      const r = await fetch('/api/public/' + (editing ? 'usulan' : 'submit'), {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing ? { ...pengusul, ...kand, level, extra, id: editing } : { ...pengusul, ...kand, level, extra, website }),
      });
      const j = await r.json();
      if (!j.ok) {
        if (r.status === 401) setMe(null);
        throw new Error(j.error || 'Gagal mengirim.');
      }
      try {
        const raw = localStorage.getItem(LS);
        const old = raw ? JSON.parse(raw) : {};
        localStorage.setItem(LS, JSON.stringify({ ...old, ...pengusul, kodeGrup: me?.kode || old.kodeGrup }));
      } catch {}
      if (editing) {
        setEditing(null);
        setKand({ ...blankKandidat });
        setExtra({});
        setRound((n) => n + 1);
        setDone({ nama: kand.namaKandidat || '(tanpa nama)', count: -1 });
        await loadMine();
        setView('list');
        top.current?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      count.current += 1;
      setMine(null);
      setDone({ nama: kand.namaKandidat || '(tanpa nama)', count: count.current });
      setKand({ ...blankKandidat });
      setExtra({});
      setRound((n) => n + 1);
      top.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => namaRef.current?.focus({ preventScroll: true }), 600);
    } catch (err: any) {
      setError(err.message || 'Gagal mengirim.');
    } finally {
      setSending(false);
    }
  }

  function valueOf(key: string): string {
    if (key in pengusul) return (pengusul as any)[key] || '';
    if (key === 'tanggalLahir') return kand.tanggalLahir || kand.usia || '';
    if (key in kand) return (kand as any)[key] || '';
    return extra[key] || '';
  }
  const setX = (key: string, v: string) => setExtra((x) => ({ ...x, [key]: v }));
  /** Kolom ini wajib untuk usulan yang sedang diisi? (dapil tanpa daftar dan alamat domisili tersembunyi tidak dihitung) */
  const needs = (f: FieldDef) => {
    if (!required[f.key]) return false;
    if (f.key === 'dapil' && !dapilList.length) return false;
    if (f.key === 'alamatDomisili' && extra.domisili !== 'Berbeda (isi alamat)') return false;
    return true;
  };
  const isMissing = (key: string) => attempted && !valueOf(key).trim() && FIELDS.some((f) => f.key === key && needs(f));
  const reqAll = FIELDS.filter(needs);
  const reqKosong = reqAll.filter((f) => !valueOf(f.key).trim()).length;
  const lab = (f: FieldDef) => (
    <>
      {f.label}{' '}
      {required[f.key] ? <span className="badge-req">WAJIB</span> : <span className="badge-opt">opsional</span>}
    </>
  );

  /** Satu kolom isian, sesuai jenisnya. */
  function renderField(f: FieldDef) {
    const id = `f-${f.key}`;
    const miss = isMissing(f.key);
    const fcls = `field${required[f.key] ? ' is-req' : ''}${miss ? ' missing' : ''}`;
    const L = (children: React.ReactNode) => (
      <div className={fcls} id={`wrap-${f.key}`} key={f.key}>
        {children}
        {miss && <div className="ferr">Wajib diisi</div>}
      </div>
    );
    const k = f.key;
    // ── kolom inti (tersimpan di properti usulan) ──
    if (k === 'juruInput' || k === 'namaPengusul' || k === 'hpPengusul')
      return L(
        <>
          <label htmlFor={id}>{lab(f)}</label>
          <input id={id} type={k === 'hpPengusul' ? 'tel' : 'text'} inputMode={k === 'hpPengusul' ? 'tel' : undefined} autoComplete={k === 'hpPengusul' ? 'tel' : 'name'} value={(pengusul as any)[k]} onChange={(e) => setPengusul((s) => ({ ...s, [k]: e.target.value }))} placeholder={f.placeholder} />
        </>,
      );
    if (k === 'saluran')
      return L(
        <>
          <label htmlFor={id}>{lab(f)}</label>
          <select id={id} value={pengusul.saluran} onChange={(e) => setPengusul((s) => ({ ...s, saluran: e.target.value }))}>
            <option value="">— pilih jalur —</option>
            {(editing && pengusul.saluran && !jalurAktif.includes(pengusul.saluran) ? [pengusul.saluran, ...jalurAktif] : jalurAktif).map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </>,
      );
    if (k === 'namaKandidat')
      return L(
        <>
          <label htmlFor={id}>{lab(f)}</label>
          <input id={id} ref={namaRef} type="text" value={kand.namaKandidat} onChange={set('namaKandidat')} />
        </>,
      );
    if (k === 'jenisKelamin')
      return L(
        <>
          <span className="lab">{lab(f)}</span>
          <div className="radios">
            {JENIS_KELAMIN.map((j) => (
              <label key={j} className={`radio ${kand.jenisKelamin === j ? 'on' : ''}`}>
                <input type="radio" name="jk" checked={kand.jenisKelamin === j} onChange={() => setKand((s) => ({ ...s, jenisKelamin: j }))} />
                {j}
              </label>
            ))}
          </div>
        </>,
      );
    if (k === 'tanggalLahir')
      return (
        <div className="grid2" key={k}>
          <div className={fcls} id={`wrap-${k}`}>
            <label htmlFor="tl">{lab(f)}</label>
            <DateField key={`tl-${round}`} id="tl" value={kand.tanggalLahir} onChange={(v) => setKand((s) => ({ ...s, tanggalLahir: v }))} />
            {miss && <div className="ferr">Isi tanggal lahir atau usia</div>}
          </div>
          <div className="field">
            <label htmlFor="us">atau Usia (tahun)</label>
            <input id="us" type="number" inputMode="numeric" min={15} max={110} value={kand.tanggalLahir ? '' : kand.usia} disabled={!!kand.tanggalLahir} onChange={set('usia')} placeholder={kand.tanggalLahir ? 'dihitung dari tanggal lahir' : 'Bila tanggal lahir tidak diketahui'} />
          </div>
        </div>
      );
    if (k === 'dapil')
      return L(
        <>
          <label htmlFor="dp">{lab(f)}</label>
          <Pick key={`dp-${level}-${round}`} id="dp" options={dapilList} allowOther={false} value={kand.dapil} onChange={(v) => setKand((s) => ({ ...s, dapil: v }))} placeholder={levelMeta?.dapilHint} />
        </>,
      );
    if (k === 'kabKotaAsal')
      return L(
        <>
          <label htmlFor="kk">{lab(f)}</label>
          <Pick key={`kk-${round}`} id="kk" options={KABKOTA_JATIM} value={kand.kabKotaAsal} onChange={(v) => setKand((s) => ({ ...s, kabKotaAsal: v, kecamatanAsal: v === s.kabKotaAsal ? s.kecamatanAsal : '' }))} otherLabel="Lainnya (luar Jawa Timur)" placeholder="Ketik nama kabupaten/kota" />
        </>,
      );
    if (k === 'kecamatanAsal')
      return L(
        <>
          <label htmlFor="kc">{lab(f)}</label>
          <Pick key={`kc-${kand.kabKotaAsal}-${round}`} id="kc" options={KECAMATAN_JATIM[kand.kabKotaAsal] || []} value={kand.kecamatanAsal} onChange={(v) => setKand((s) => ({ ...s, kecamatanAsal: v }))} placeholder={kand.kabKotaAsal ? 'Ketik nama kecamatan' : 'Pilih kabupaten/kota dulu'} />
        </>,
      );
    if (k === 'alasan')
      return L(
        <>
          <label htmlFor={id}>{lab(f)}</label>
          <textarea id={id} rows={3} maxLength={600} value={kand.alasan} onChange={(e) => setKand((s) => ({ ...s, alasan: e.target.value }))} placeholder="Jelaskan singkat mengapa kandidat ini diusulkan" style={{ width: '100%' }} />
        </>,
      );
    if (k === 'hpKandidat')
      return L(
        <>
          <label htmlFor={id}>{lab(f)}</label>
          <input id={id} type="tel" inputMode="tel" value={kand.hpKandidat} onChange={set('hpKandidat')} placeholder={f.placeholder} />
        </>,
      );
    if (k === 'pendidikan')
      return L(
        <>
          <label htmlFor={id}>{lab(f)}</label>
          <select id={id} value={kand.pendidikan} onChange={set('pendidikan')}>
            <option value="">— pilih —</option>
            {PENDIDIKAN.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </>,
      );
    // ── kolom tambahan (tersimpan di extra) ──
    if (k === 'alamatDomisili' && extra.domisili !== 'Berbeda (isi alamat)') return null;
    const v = extra[k] || '';
    if (f.type === 'riwayat') return L(<><span className="lab">{lab(f)}</span><RiwayatField key={`rw-${round}`} value={v} onChange={(x) => setX(k, x)} /></>);
    if (f.type === 'check')
      return L(
        <label className={`radio ${v === 'Ya' ? 'on' : ''}`} style={{ alignSelf: 'flex-start' }}>
          <input type="checkbox" checked={v === 'Ya'} onChange={(e) => setX(k, e.target.checked ? 'Ya' : '')} />
          {lab(f)}
        </label>,
      );
    if (f.type === 'radio')
      return L(
        <>
          <span className="lab">{lab(f)}</span>
          <div className="radios">
            {f.options!.map((o) => (
              <label key={o} className={`radio ${v === o ? 'on' : ''}`}>
                <input type="radio" name={id} checked={v === o} onChange={() => setX(k, o)} />
                {o}
              </label>
            ))}
          </div>
        </>,
      );
    if (f.type === 'select')
      return L(
        <>
          <label htmlFor={id}>{lab(f)}</label>
          <select id={id} value={v} onChange={(e) => setX(k, e.target.value)}>
            <option value="">— pilih —</option>
            {f.options!.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </>,
      );
    if (f.type === 'textarea')
      return L(
        <>
          <label htmlFor={id}>{lab(f)}</label>
          <textarea id={id} rows={2} maxLength={f.max} value={v} onChange={(e) => setX(k, e.target.value)} placeholder={f.placeholder} style={{ width: '100%' }} />
        </>,
      );
    return L(
      <>
        <label htmlFor={id}>{lab(f)}</label>
        <input
          id={id}
          type={f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : 'text'}
          inputMode={f.type === 'tel' ? 'tel' : f.type === 'digits' || f.type === 'year' ? 'numeric' : f.type === 'email' ? 'email' : undefined}
          maxLength={f.type === 'year' ? 4 : f.max}
          value={v}
          onChange={(e) => setX(k, f.type === 'digits' || f.type === 'year' ? e.target.value.replace(/\D/g, '') : e.target.value)}
          placeholder={f.placeholder}
        />
      </>,
    );
  }

  const set = (k: keyof typeof blankKandidat) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setKand((s) => ({ ...s, [k]: e.target.value }));

  const allClosed = levels && levels.every((l) => !l.open);

  return (
    <div className={`wrap${me?.viewer ? ' pantau-wrap' : ''}`}>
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
          <p className="sub">Gunakan user dan kata sandi yang diberikan koordinator.</p>
          <div className="field">
            <label htmlFor="lkode">User</label>
            <input id="lkode" type="text" autoCapitalize="characters" autoComplete="username" autoCorrect="off" spellCheck={false} value={lg.kode} onChange={(e) => setLg((x) => ({ ...x, kode: e.target.value }))} placeholder="User" />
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

      {me?.viewer && (
        <Pantau
          onExpired={() => {
            setMe(null);
            setLgErr('Sesi habis. Silakan masuk lagi.');
          }}
        />
      )}

      {me && !me.viewer && (
        <div className="tabs" role="tablist">
          <button type="button" className={`tab ${view === 'form' ? 'on' : ''}`} onClick={() => setView('form')}>
            {editing ? 'Ubah usulan' : 'Isi usulan'}
          </button>
          <button
            type="button"
            className={`tab ${view === 'list' ? 'on' : ''}`}
            onClick={() => {
              setView('list');
              loadMine();
            }}
          >
            Usulan saya{mine ? ` (${mine.length})` : ''}
          </button>
        </div>
      )}

      {me && !me.viewer && view === 'list' && (
        <div className="card">
          <h2>Usulan saya</h2>
          <p className="sub">Usulan yang sudah dikirim oleh grup ini. Tekan <b>Ubah</b> untuk memperbaiki data.</p>
          {!mine && !mineErr && <p className="hint">Memuat…</p>}
          {mineErr && <p className="hint">Daftar usulan belum bisa dimuat.</p>}
          {mine && !mine.length && <p className="hint">Belum ada usulan dari grup ini.</p>}
          {mine?.map((s) => {
            const lv = levels?.find((l) => l.key === s.level);
            return (
              <div className="mine" key={s.id}>
                <div>
                  <b>{s.namaKandidat || '(tanpa nama)'}</b>
                  <small>
                    {lv?.label || s.level}
                    {s.dapil ? ` · ${s.dapil}` : ''}
                    {s.saluran ? ` · Jalur ${s.saluran}` : ''}
                  </small>
                  <small>Pengusul: {s.namaPengusul}{s.updatedAt ? ' · diubah' : ''}</small>
                </div>
                <button type="button" className="btn ghost sm" disabled={lv ? !lv.open : false} onClick={() => startEdit(s)} title={lv && !lv.open ? 'Tingkat ini sudah ditutup' : ''}>
                  Ubah
                </button>
              </div>
            );
          })}
        </div>
      )}

      {me && !me.viewer && view === 'form' && (
      <div className="card">
        <h2>{editing ? 'Ubah usulan' : 'Usulan Bakal Calon Anggota Dewan'}</h2>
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
                  disabled={!l.open || (!!editing && l.key !== level)}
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

      {me && !me.viewer && view === 'form' && levels && cur?.open && (
        <form className="card" onSubmit={submit} noValidate>

          {SECTIONS.map((sec, si) => {
            const fs = FIELDS.filter((f) => f.section === sec);
            const nReq = fs.filter(needs).length;
            const nKosong = fs.filter((f) => needs(f) && !valueOf(f.key).trim()).length;
            const isOpen = openSec[sec] ?? (si < 3 || nReq > 0);
            return (
              <details key={sec} className="sec" open={isOpen} onToggle={(e) => setOpenSec((o) => ({ ...o, [sec]: (e.target as HTMLDetailsElement).open }))}>
                <summary>
                  {sec === 'Profil kandidat' ? `Kandidat · ${cur.label}` : sec}
                  {nReq > 0 && (
                    <small className={attempted && nKosong > 0 ? 'sec-bad' : ''}>
                      {' '}· {nReq - nKosong}/{nReq} wajib terisi{attempted && nKosong > 0 ? ` · ${nKosong} belum diisi` : ''}
                    </small>
                  )}
                </summary>
                {fs.map((f) => renderField(f))}
              </details>
            );
          })}

          <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />

          <p className="hint" style={{ marginBottom: 14 }}>
            Kolom bertanda <span className="badge-req">WAJIB</span> harus diisi. Kolom <span className="badge-opt">opsional</span> boleh dilengkapi menyusul lewat tab <b>Usulan saya</b>.
          </p>
          <div className="stickybar">
            <div className={`reqbar${reqKosong === 0 ? ' done' : ''}`} aria-live="polite">
              <div className="reqbar-t">{reqKosong === 0 ? '✓ Semua kolom wajib sudah terisi' : `Kolom wajib terisi: ${reqAll.length - reqKosong} dari ${reqAll.length}`}</div>
              <div className="reqbar-b"><span style={{ width: `${reqAll.length ? ((reqAll.length - reqKosong) / reqAll.length) * 100 : 100}%` }} /></div>
            </div>
            <button className="btn block" type="submit" disabled={sending}>
              {sending ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Kirim usulan'}
            </button>
            {editing && (
              <button className="btn ghost block" type="button" onClick={cancelEdit} style={{ marginTop: 8 }}>
                Batal
              </button>
            )}
          </div>
        </form>
      )}

      {me && !me.viewer && levels && level && cur && !cur.open && !allClosed && (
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

const pad2 = (n: number) => String(n).padStart(2, '0');
const isoToDisp = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

/** Tanggal lahir diketik langsung (hanya angka, garis miring otomatis): 17081980 → 17/08/1980. Nilai disimpan sebagai yyyy-mm-dd. */
function DateField({ id, value, onChange }: { id: string; value: string; onChange: (iso: string) => void }) {
  const [text, setText] = useState(isoToDisp(value));
  const [bad, setBad] = useState(false);
  function handle(raw: string) {
    const d = raw.replace(/\D/g, '').slice(0, 8);
    let out = d;
    if (d.length > 4) out = `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
    else if (d.length > 2) out = `${d.slice(0, 2)}/${d.slice(2)}`;
    setText(out);
    if (d.length < 8) {
      setBad(false);
      return onChange('');
    }
    const dd = Number(d.slice(0, 2)),
      mm = Number(d.slice(2, 4)),
      yy = Number(d.slice(4));
    const dt = new Date(yy, mm - 1, dd);
    const ok = dt.getFullYear() === yy && dt.getMonth() === mm - 1 && dt.getDate() === dd && dt.getTime() <= Date.now() && yy >= 1900;
    setBad(!ok);
    onChange(ok ? `${yy}-${pad2(mm)}-${pad2(dd)}` : '');
  }
  return (
    <>
      <input id={id} type="text" inputMode="numeric" autoComplete="off" maxLength={10} value={text} onChange={(e) => handle(e.target.value)} placeholder="hh/bb/tttt, mis. 17/08/1980" />
      {bad && <div className="verify err">Tanggal tidak valid.</div>}
    </>
  );
}

/** Riwayat organisasi/jabatan publik: sampai 5 baris. Disimpan sebagai teks "organisasi | jabatan | periode" per baris. */
function RiwayatField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const parse = (v: string) => (v ? v.split('\n').map((l) => { const p = l.split('|').map((x) => x.trim()); return [p[0] || '', p[1] || '', p[2] || '']; }) : []);
  const [rows, setRows] = useState<string[][]>(() => { const r = parse(value); return r.length ? r : [['', '', '']]; });
  const push = (r: string[][]) => {
    setRows(r);
    onChange(r.filter((x) => x.some(Boolean)).map((x) => x.join(' | ')).join('\n'));
  };
  return (
    <div className="riwayat">
      {rows.map((r, i) => (
        <div className="rw" key={i}>
          <input type="text" aria-label={`Organisasi/lembaga ${i + 1}`} placeholder="Organisasi / lembaga" value={r[0]} onChange={(e) => push(rows.map((x, j) => (j === i ? [e.target.value.replace(/\|/g, ' '), x[1], x[2]] : x)))} />
          <input type="text" aria-label={`Jabatan ${i + 1}`} placeholder="Jabatan" value={r[1]} onChange={(e) => push(rows.map((x, j) => (j === i ? [x[0], e.target.value.replace(/\|/g, ' '), x[2]] : x)))} />
          <input type="text" aria-label={`Periode ${i + 1}`} placeholder="Periode (mis. 2019–2024)" value={r[2]} onChange={(e) => push(rows.map((x, j) => (j === i ? [x[0], x[1], e.target.value.replace(/\|/g, ' ')] : x)))} />
        </div>
      ))}
      {rows.length < RIWAYAT_MAX && (
        <button type="button" className="btn ghost sm" onClick={() => setRows([...rows, ['', '', '']])}>
          + Tambah baris
        </button>
      )}
    </div>
  );
}
