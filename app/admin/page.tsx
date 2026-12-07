'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Logo from '@/components/Logo';
import { usePopup } from '@/components/Popup';
import { APP_NAME, DAPIL_SUGGEST, LEVELS, SALURAN, levelLabel, levelShort, type LevelKey } from '@/lib/constants';
import { FIELDS, SECTIONS, defaultRequiredMap } from '@/lib/fields';
import type { AppData, Group, Submission } from '@/lib/types';

type Tab = 'usulan' | 'grup' | 'dapil' | 'kolom' | 'ekspor';
const PAGE = 50;

const wib = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
};

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [pw, setPw] = useState('');
  const [data, setData] = useState<AppData | null>(null);
  const [backend, setBackend] = useState('');
  const [sandi, setSandi] = useState<Record<string, string>>({});
  const [sandiAman, setSandiAman] = useState(false);
  const [tab, setTab] = useState<Tab>('usulan');
  const { notify, ask } = usePopup();
  const [busy, setBusy] = useState(false);

  const say = useCallback((text: string, err = false) => notify(text, err ? 'err' : 'ok'), [notify]);

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/data', { cache: 'no-store' });
    if (r.status === 401) return setAuthed(false);
    const j = await r.json();
    if (!j.ok) {
      setAuthed(true);
      return say(j.error || 'Gagal memuat data.', true);
    }
    setAuthed(true);
    setData(j.data);
    setBackend(j.backend);
    setSandi(j.sandi || {});
    setSandiAman(!!j.sandiAman);
  }, [say]);

  useEffect(() => {
    load().catch(() => setAuthed(false));
  }, [load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw }),
    });
    const j = await r.json();
    if (!j.ok) return notify(j.error || 'Gagal masuk.', 'err', 'Gagal masuk');
    setPw('');
    await load();
  }

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    setData(null);
    setAuthed(false);
  }

  async function api(url: string, method: string, body?: unknown) {
    const r = await fetch(url, {
      method,
      headers: body instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({ ok: false, error: 'Respons tidak terbaca.' }));
    if (!j.ok) throw new Error(j.error || 'Gagal.');
    return j;
  }

  async function download(url: string) {
    setBusy(true);
    try {
      const r = await fetch(url);
      if (!r.ok) {
        const j = await r.json().catch(() => null);
        throw new Error(j?.error || `Gagal mengunduh (${r.status}).`);
      }
      const cd = r.headers.get('Content-Disposition') || '';
      const m = /filename="([^"]+)"/.exec(cd);
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = m ? decodeURIComponent(m[1]) : 'unduhan';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e: any) {
      say(e.message || 'Gagal mengunduh.', true);
    } finally {
      setBusy(false);
    }
  }

  async function toggleLevel(key: LevelKey, open: boolean) {
    if (!data) return;
    const prev = data;
    setData({ ...data, settings: { ...data.settings, levels: { ...data.settings.levels, [key]: { open } } } });
    try {
      await api('/api/admin/levels', 'POST', { level: key, open });
      say(`${levelLabel(key)} ${open ? 'dibuka' : 'ditutup'}.`);
    } catch (e: any) {
      setData(prev);
      say(e.message, true);
    }
  }

  if (authed === null) return <div className="wrap"><p className="hint">Memuat…</p></div>;

  if (!authed) {
    return (
      <div className="wrap">
        <div className="login card">
          <div className="brand" style={{ paddingTop: 0 }}>
            <Logo />
            <div>
              <h1>{APP_NAME}</h1>
              <p>Dashboard Admin</p>
            </div>
          </div>
          <form onSubmit={login}>
            <div className="field">
              <label htmlFor="pw">Kata sandi admin</label>
              <input id="pw" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            <button className="btn block" type="submit">
              Masuk
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap wide">
      <header className="brand">
        <Logo />
        <div>
          <h1>{APP_NAME} · Admin</h1>
          <p>
            Penyimpanan: <b>{backend === 'github' ? 'GitHub data.json' : 'berkas lokal (uji coba)'}</b>
          </p>
        </div>
        <div className="spacer" />
        <button className="btn ghost sm" onClick={() => load()}>
          Muat ulang
        </button>
        <button className="btn ghost sm" onClick={logout}>
          Keluar
        </button>
      </header>

      {!data ? (
        <p className="hint">Data belum termuat.</p>
      ) : (
        <>
          <Stats data={data} onToggle={toggleLevel} />
          <div className="tabs" role="tablist">
            {(
              [
                ['usulan', `Usulan (${data.submissions.length})`],
                ['grup', `Kode Grup (${data.groups.length})`],
                ['dapil', 'Atur Dapil'],
                ['kolom', 'Atur Kolom'],
                ['ekspor', 'Ekspor Dokumen'],
              ] as [Tab, string][]
            ).map(([k, t]) => (
              <button key={k} className={`tab ${tab === k ? 'on' : ''}`} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {t}
              </button>
            ))}
          </div>

          {tab === 'usulan' && (
            <UsulanTab
              data={data}
              busy={busy}
              onDownload={download}
              onSetDapil={async (ids, dapil) => {
                try {
                  await api('/api/admin/submissions', 'PATCH', { ids, dapil });
                  await load();
                  say(dapil ? `Dapil "${dapil}" disimpan untuk ${ids.length} usulan.` : `Dapil dikosongkan untuk ${ids.length} usulan.`);
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
              onDelete={async (ids) => {
                try {
                  const j = await api('/api/admin/submissions', 'DELETE', { ids });
                  say(`${j.deleted} usulan dihapus.`);
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
            />
          )}
          {tab === 'grup' && (
            <GrupTab
              data={data}
              sandi={sandi}
              sandiAman={sandiAman}
              busy={busy}
              onDownload={download}
              onUpload={async (file, mode) => {
                const fd = new FormData();
                fd.append('file', file);
                fd.append('mode', mode);
                try {
                  const j = await api('/api/admin/groups', 'POST', fd);
                  const skip = j.skipped?.length ? ` · ${j.skipped.length} baris dilewati` : '';
                  say(`Kode grup: ${j.added} baru, ${j.updated} diperbarui, total ${j.total}${skip}.`);
                  if (j.skipped?.length) {
                    // tampilkan alasan baris yang dilewati supaya bisa diperbaiki
                    setTimeout(() => say(j.skipped.slice(0, 4).map((s: any) => `Baris ${s.row}: ${s.reason}`).join(' | '), true), 3200);
                  }
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
              onSaveList={async (text, removing) => {
                if (removing > 0 && !(await ask(`${removing} kode grup akan dihapus (usulan yang sudah masuk tidak ikut terhapus).`, { title: 'Hapus kode grup?', okLabel: 'Ya, hapus', danger: true }))) return;
                try {
                  const j = await api('/api/admin/groups', 'PUT', { text });
                  say(`Daftar kode grup disimpan: ${j.added} baru, ${j.removed} dihapus, total ${j.total}.`);
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
              onSetSaluran={async (kode, saluran) => {
                try {
                  await api('/api/admin/groups', 'PATCH', { kode, saluran });
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
              onToggle={async (kode, aktif) => {
                try {
                  await api('/api/admin/groups', 'PATCH', { kode, aktif });
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
              onDelete={async (kode) => {
                if (!(await ask(`Hapus kode grup ${kode}? Usulan yang sudah masuk tidak ikut terhapus.`, { title: 'Hapus kode grup?', okLabel: 'Ya, hapus', danger: true }))) return;
                try {
                  await api('/api/admin/groups', 'DELETE', { kode });
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
            />
          )}
          {tab === 'dapil' && (
            <DapilTab
              data={data}
              busy={busy}
              onSave={async (level, list) => {
                try {
                  await api('/api/admin/levels', 'POST', { dapilLevel: level, dapilList: list });
                  say('Daftar dapil disimpan.');
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
            />
          )}
          {tab === 'kolom' && (
            <KolomTab
              data={data}
              busy={busy}
              onSave={async (requiredMap) => {
                try {
                  await api('/api/admin/levels', 'POST', { requiredMap });
                  say('Aturan kolom wajib disimpan.');
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
            />
          )}
          {tab === 'ekspor' && (
            <EksporTab
              data={data}
              busy={busy}
              onDownload={download}
              onSaveBaj={async (baj) => {
                try {
                  await api('/api/admin/levels', 'POST', { baj });
                  say('Isian BAJ-1 disimpan.');
                  await load();
                } catch (e: any) {
                  say(e.message, true);
                }
              }}
            />
          )}
        </>
      )}

    </div>
  );
}

// ───────────────────────── Ringkasan ─────────────────────────

function Stats({ data, onToggle }: { data: AppData; onToggle: (k: LevelKey, open: boolean) => void }) {
  const count = (k: LevelKey) => data.submissions.filter((s) => s.level === k).length;
  return (
    <div className="stats">
      {LEVELS.map((l) => {
        const open = data.settings.levels[l.key].open;
        return (
          <div className="stat lv" key={l.key}>
            <div className="n">{count(l.key)}</div>
            <div className="t">{l.label}</div>
            <label className="switch">
              <input type="checkbox" checked={open} onChange={(e) => onToggle(l.key, e.target.checked)} />
              {open ? 'Dibuka' : 'Ditutup'}
            </label>
          </div>
        );
      })}
      <div className="stat">
        <div className="n">{data.submissions.length}</div>
        <div className="t">Total usulan · {data.groups.filter((g) => g.aktif).length} grup aktif</div>
      </div>
    </div>
  );
}

// ───────────────────────── Usulan ─────────────────────────

function UsulanTab({
  data,
  busy,
  onDownload,
  onDelete,
  onSetDapil,
}: {
  data: AppData;
  busy: boolean;
  onDownload: (u: string) => void;
  onDelete: (ids: string[]) => Promise<void>;
  onSetDapil: (ids: string[], dapil: string) => Promise<void>;
}) {
  const { ask } = usePopup();
  const [noDapil, setNoDapil] = useState(false);
  const [bulkDapil, setBulkDapil] = useState('');
  const [level, setLevel] = useState('');
  const [kode, setKode] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [sel, setSel] = useState<Set<string>>(new Set());

  const gmap = useMemo(() => new Map(data.groups.map((g) => [g.kode, g])), [data.groups]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return [...data.submissions]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((s) => (!level || s.level === level) && (!kode || s.kodeGrup === kode) && (!noDapil || !s.dapil))
      .filter(
        (s) =>
          !needle ||
          [s.namaKandidat, s.alasan || '', s.namaPengusul, s.juruInput || '', s.saluran || '', s.hpKandidat, s.hpPengusul, s.dapil, s.kabKotaAsal, s.kecamatanAsal, s.kodeGrup]
            .join(' ')
            .toLowerCase()
            .includes(needle),
      );
  }, [data.submissions, level, kode, q, noDapil]);

  const dapilOptions = useMemo(() => {
    const set = new Set<string>();
    (level ? data.settings.dapil?.[level as LevelKey] || [] : Object.values(data.settings.dapil || {}).flat()).forEach((d) => set.add(d));
    data.submissions.forEach((s) => s.dapil && (!level || s.level === level) && set.add(s.dapil));
    return [...set];
  }, [data.submissions, level]);
  const belumDapil = data.submissions.filter((s) => !s.dapil).length;

  const shown = rows.slice(0, limit);
  const allShownSelected = shown.length > 0 && shown.every((s) => sel.has(s.id));
  const qs = new URLSearchParams({ ...(level && { level }), ...(kode && { kode }) }).toString();

  return (
    <>
      <div className="toolbar">
        <input type="search" placeholder="Cari nama, HP, dapil, kecamatan…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
        <select value={level} onChange={(e) => { setLevel(e.target.value); setLimit(PAGE); }} aria-label="Tingkat">
          <option value="">Semua tingkat</option>
          {LEVELS.map((l) => (
            <option key={l.key} value={l.key}>
              {l.label}
            </option>
          ))}
        </select>
        <select value={kode} onChange={(e) => { setKode(e.target.value); setLimit(PAGE); }} aria-label="Grup">
          <option value="">Semua grup</option>
          {data.groups.map((g) => (
            <option key={g.kode} value={g.kode}>
              {g.kode} · {g.nama}
            </option>
          ))}
        </select>
        <label className="chk">
          <input type="checkbox" checked={noDapil} onChange={(e) => { setNoDapil(e.target.checked); setLimit(PAGE); }} /> Belum ada dapil ({belumDapil})
        </label>
        <div className="grow" />
        <button className="btn ghost sm" disabled={busy || !rows.length} onClick={() => onDownload(`/api/admin/export/rekap?${qs}`)}>
          Unduh Rekap Excel ({rows.length})
        </button>
        <button className="btn ghost sm" disabled={busy || !rows.length || rows.length > 150} title={rows.length > 150 ? 'Maks 150 sekaligus; persempit filter' : ''} onClick={() => onDownload(`/api/admin/export/fj1?${qs}`)}>
          Unduh FJ-1 (zip)
        </button>
        <button
          className="btn danger sm"
          disabled={!sel.size}
          onClick={async () => {
            if (!(await ask(`Hapus ${sel.size} usulan terpilih? Tindakan ini tidak bisa dibatalkan.`, { title: 'Hapus usulan?', okLabel: 'Ya, hapus', danger: true }))) return;
            await onDelete([...sel]);
            setSel(new Set());
          }}
        >
          Hapus terpilih ({sel.size})
        </button>
      </div>

      {sel.size > 0 && (
        <div className="toolbar bulk">
          <b>{sel.size} terpilih</b>
          <input list="dapil-opts" value={bulkDapil} onChange={(e) => setBulkDapil(e.target.value)} placeholder="Pilih / ketik dapil" aria-label="Dapil untuk yang terpilih" />
          <button
            className="btn sm"
            disabled={busy}
            onClick={async () => {
              await onSetDapil([...sel], bulkDapil.trim());
              setBulkDapil('');
              setSel(new Set());
            }}
          >
            Terapkan dapil
          </button>
        </div>
      )}
      <datalist id="dapil-opts">
        {dapilOptions.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>

      <div className="tablewrap">
        {!rows.length ? (
          <div className="empty">Belum ada usulan{level || kode || q ? ' pada filter ini' : ''}.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Pilih semua yang tampil"
                    checked={allShownSelected}
                    onChange={(e) => {
                      const n = new Set(sel);
                      shown.forEach((s) => (e.target.checked ? n.add(s.id) : n.delete(s.id)));
                      setSel(n);
                    }}
                  />
                </th>
                <th>Waktu (WIB)</th>
                <th>Tingkat</th>
                <th>Grup</th>
                <th>Kandidat</th>
                <th>JK / Usia</th>
                <th>Pendidikan</th>
                <th>HP kandidat</th>
                <th>Dapil</th>
                <th>Asal</th>
                <th>Pengusul</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <Row key={s.id} s={s} g={gmap.get(s.kodeGrup)} checked={sel.has(s.id)} onCheck={(v) => { const n = new Set(sel); v ? n.add(s.id) : n.delete(s.id); setSel(n); }} busy={busy} onDownload={onDownload} onSetDapil={onSetDapil} />
              ))}
            </tbody>
          </table>
        )}
      </div>
      {rows.length > shown.length && (
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <button className="btn ghost sm" onClick={() => setLimit((l) => l + PAGE)}>
            Tampilkan {Math.min(PAGE, rows.length - shown.length)} lagi (dari {rows.length - shown.length} tersisa)
          </button>
        </div>
      )}
    </>
  );
}

function Row({ s, g, checked, onCheck, busy, onDownload, onSetDapil }: { s: Submission; g?: Group; checked: boolean; onCheck: (v: boolean) => void; busy: boolean; onDownload: (u: string) => void; onSetDapil: (ids: string[], dapil: string) => Promise<void> }) {
  const [dv, setDv] = useState(s.dapil);
  useEffect(() => setDv(s.dapil), [s.dapil]);
  const save = () => {
    const v = dv.trim();
    if (v !== s.dapil) onSetDapil([s.id], v);
  };
  const asal = [s.kecamatanAsal, s.kabKotaAsal].filter(Boolean).join(', ');
  return (
    <tr>
      <td><input type="checkbox" checked={checked} onChange={(e) => onCheck(e.target.checked)} aria-label={`Pilih ${s.namaKandidat}`} /></td>
      <td>{wib(s.createdAt)}</td>
      <td><span className="tag">{levelShort(s.level)}</span></td>
      <td>
        <b style={{ whiteSpace: 'nowrap' }}>{s.kodeGrup}</b>
        <small>{g?.nama || '(kode tidak ada di daftar)'}</small>
      </td>
      <td>
        <b>{s.namaKandidat || '—'}</b>
        {s.alasan ? <small title={s.alasan}>Alasan: {s.alasan.length > 70 ? s.alasan.slice(0, 70) + '…' : s.alasan}</small> : null}
      </td>
      <td>
        {s.jenisKelamin || '—'}
        <small>{s.usia ? `${s.usia} th` : '—'}{s.tanggalLahir ? ` · ${s.tanggalLahir}` : ''}</small>
      </td>
      <td>{s.pendidikan || '—'}</td>
      <td>{s.hpKandidat || '—'}</td>
      <td>
        <input className="dapil-in" list="dapil-opts" value={dv} onChange={(e) => setDv(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} placeholder="pilih dapil" aria-label={`Dapil ${s.namaKandidat}`} />
      </td>
      <td>{asal || '—'}</td>
      <td>
        {s.namaPengusul}
        <small>{s.hpPengusul}{s.saluran ? ` · Jalur ${s.saluran}` : ''}</small>
        {s.juruInput ? <small>Juru input: {s.juruInput}</small> : null}
      </td>
      <td className="act">
        <button className="btn ghost sm" disabled={busy} onClick={() => onDownload(`/api/admin/export/fj1?id=${encodeURIComponent(s.id)}`)}>
          FJ-1
        </button>
      </td>
    </tr>
  );
}

// ───────────────────────── Atur Dapil ─────────────────────────

function KolomTab({ data, busy, onSave }: { data: AppData; busy: boolean; onSave: (m: Record<string, boolean>) => Promise<void> }) {
  const [req, setReq] = useState<Record<string, boolean>>(() => ({ ...defaultRequiredMap(), ...(data.settings.required || {}) }));
  const saved = { ...defaultRequiredMap(), ...(data.settings.required || {}) };
  const dirty = FIELDS.some((f) => !!req[f.key] !== !!saved[f.key]);
  const nReq = FIELDS.filter((f) => req[f.key]).length;
  return (
    <div className="card">
      <h2>Atur kolom wajib diisi</h2>
      <p className="sub">
        Semua kolom Rekap tampil di formulir. Centang <b>Wajib</b> bagi kolom yang harus diisi sebelum usulan bisa dikirim ({nReq} wajib saat ini). Berlaku juga saat pengusul mengubah usulannya.
      </p>
      {SECTIONS.map((sec) => (
        <div key={sec} style={{ marginBottom: 14 }}>
          <div className="sect">{sec}</div>
          {FIELDS.filter((f) => f.section === sec).map((f) => (
            <label key={f.key} className="radio" style={{ display: 'flex', gap: 8, padding: '6px 0', cursor: 'pointer' }}>
              <input type="checkbox" checked={!!req[f.key]} onChange={(e) => setReq({ ...req, [f.key]: e.target.checked })} />
              <span>
                {f.label} {req[f.key] ? <b>— wajib</b> : <span style={{ color: 'var(--muted)' }}>— boleh kosong</span>}
              </span>
            </label>
          ))}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn sm" disabled={busy || !dirty} onClick={() => onSave(req)}>
          Simpan
        </button>
        <button className="btn ghost sm" disabled={busy} onClick={() => setReq(defaultRequiredMap())}>
          Kembalikan bawaan
        </button>
      </div>
    </div>
  );
}

function DapilTab({ data, busy, onSave }: { data: AppData; busy: boolean; onSave: (level: LevelKey, list: string) => Promise<void> }) {
  const [text, setText] = useState<Record<string, string>>(() =>
    Object.fromEntries(LEVELS.map((l) => [l.key, (data.settings.dapil?.[l.key] || []).join('\n')])),
  );
  return (
    <div className="grid3">
      {LEVELS.map((l) => {
        const saved = (data.settings.dapil?.[l.key] || []).join('\n');
        const dirty = text[l.key].trim() !== saved.trim();
        const n = text[l.key].split(/\r?\n/).filter((x) => x.trim()).length;
        return (
          <div className="card" key={l.key}>
            <h2>{l.label}</h2>
            <p className="sub">Satu dapil per baris. Daftar ini jadi pilihan di formulir ({n} dapil).</p>
            <textarea rows={12} value={text[l.key]} onChange={(e) => setText({ ...text, [l.key]: e.target.value })} placeholder={l.dapilHint} style={{ width: '100%' }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <button className="btn sm" disabled={busy || !dirty} onClick={() => onSave(l.key, text[l.key])}>
                Simpan
              </button>
              <button className="btn ghost sm" disabled={busy} onClick={() => setText({ ...text, [l.key]: DAPIL_SUGGEST[l.key].join('\n') })}>
                Isi bawaan
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ───────────────────────── Kode Grup ─────────────────────────

function GrupTab({
  data,
  busy,
  onDownload,
  onUpload,
  onToggle,
  onSetSaluran,
  onDelete,
  onSaveList,
  sandi,
  sandiAman,
}: {
  sandi: Record<string, string>;
  sandiAman: boolean;
  data: AppData;
  busy: boolean;
  onDownload: (u: string) => void;
  onSaveList: (text: string, removing: number) => Promise<void>;
  onUpload: (f: File, mode: 'merge' | 'replace') => Promise<void>;
  onToggle: (kode: string, aktif: boolean) => void;
  onSetSaluran: (kode: string, saluran: string) => void;
  onDelete: (kode: string) => void;
}) {
  const { ask } = usePopup();
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [up, setUp] = useState(false);
  const [showSandi, setShowSandi] = useState(false);
  const [copied, setCopied] = useState('');
  const copy = async (text: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(tag);
      setTimeout(() => setCopied(''), 1500);
    } catch {}
  };
  const savedText = useMemo(() => data.groups.map((g) => (g.saluran ? `${g.kode}, ${g.nama}, ${g.saluran}` : `${g.kode}, ${g.nama}`)).join('\n'), [data.groups]);
  const [text, setText] = useState(savedText);
  useEffect(() => setText(savedText), [savedText]);
  const codesIn = (t: string) => new Set(t.split(/\r?\n/).map((l) => l.split(/\t|,|;|\|/)[0].replace(/\s+/g, '').toUpperCase()).filter(Boolean));
  const nIn = codesIn(text).size;
  const removing = data.groups.filter((g) => !codesIn(text).has(g.kode)).length;
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    data.submissions.forEach((s) => m.set(s.kodeGrup, (m.get(s.kodeGrup) || 0) + 1));
    return m;
  }, [data.submissions]);

  return (
    <>
      <div className="card">
        <h2>Daftar kode grup</h2>
        <p className="sub">Satu grup per baris: <b>KODE</b>, <b>KODE, Nama grup</b>, atau <b>KODE, Nama grup, Jalur</b> (jalur: {SALURAN.slice(0, 4).join(', ')}, …, UPA, …). Bisa ditempel langsung dari Excel. Kode yang dihapus dari kotak ikut terhapus saat disimpan ({nIn} kode).</p>
        <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={'KODE, Nama grup, Jalur'} style={{ width: '100%', fontFamily: 'ui-monospace, monospace' }} />
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button className="btn sm" disabled={busy || text.trim() === savedText.trim()} onClick={() => onSaveList(text, removing)}>
            Simpan daftar
          </button>
          {removing > 0 && <small style={{ alignSelf: 'center', color: '#b42318' }}>{removing} kode akan dihapus</small>}
        </div>
      </div>

      <div className="card">
        <h2>Atau unggah template Excel</h2>
        <p className="sub">Unduh template, isi kode grup, lalu unggah kembali. Kode yang sama akan diperbarui.</p>
        <div className="toolbar">
          <button className="btn ghost sm" disabled={busy} onClick={() => onDownload('/api/admin/groups/template')}>
            Unduh template Excel
          </button>
          <input type="file" accept=".xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <select value={mode} onChange={(e) => setMode(e.target.value as any)} aria-label="Mode unggah">
            <option value="merge">Gabung (tambah / perbarui)</option>
            <option value="replace">Ganti semua kode grup</option>
          </select>
          <button
            className="btn sm"
            disabled={!file || up}
            onClick={async () => {
              if (mode === 'replace' && !(await ask('Semua kode grup lama akan diganti dengan isi berkas ini.', { title: 'Ganti semua kode grup?', okLabel: 'Ya, ganti', danger: true }))) return;
              setUp(true);
              await onUpload(file!, mode);
              setUp(false);
              setFile(null);
            }}
          >
            {up ? 'Mengunggah…' : 'Unggah'}
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Kata sandi grup</h2>
        {sandiAman ? (
          <p className="sub">Sandi dibuat otomatis dari rahasia <b>GROUP_SECRET</b> di Environment Variables (6 karakter, tidak bisa ditebak dari kode). Kode yang sama selalu menghasilkan sandi yang sama.</p>
        ) : (
          <div className="alert info">
            Sandi masih <b>kode grup dibalik</b> (mudah ditebak). Isi <b>GROUP_SECRET</b> di Environment Variables Vercel lalu Redeploy supaya sandi jadi acak dan aman.
          </div>
        )}
        <div className="toolbar">
          <button className="btn ghost sm" onClick={() => setShowSandi((v) => !v)}>
            {showSandi ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
          </button>
          <button className="btn ghost sm" disabled={!data.groups.length} onClick={() => copy(data.groups.map((g) => `${g.kode}\t${sandi[g.kode] || ''}`).join('\n'), '__all')}>
            {copied === '__all' ? 'Tersalin' : 'Salin semua (kode + sandi)'}
          </button>
        </div>
      </div>

      <div className="tablewrap" style={{ marginTop: 16 }}>
        {!data.groups.length ? (
          <div className="empty">Belum ada kode grup. Isi daftar di atas supaya pengusul bisa mengirim usulan.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama grup</th>
                <th>Sandi</th>
                <th>Jalur bawaan</th>
                <th>Kab/Kota</th>
                <th>Provinsi</th>
                <th>Usulan</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.groups.map((g) => (
                <tr key={g.kode}>
                  <td style={{ whiteSpace: 'nowrap' }}><b>{g.kode}</b></td>
                  <td>{g.nama}{g.keterangan ? <small>{g.keterangan}</small> : null}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <code>{showSandi ? sandi[g.kode] || '—' : '••••••'}</code>{' '}
                    <button type="button" className="btn ghost sm" onClick={() => copy(sandi[g.kode] || '', g.kode)}>
                      {copied === g.kode ? 'Tersalin' : 'Salin'}
                    </button>
                  </td>
                  <td>
                    <select value={g.saluran || ''} onChange={(e) => onSetSaluran(g.kode, e.target.value)} aria-label={`Jalur ${g.kode}`}>
                      <option value="">— pilih —</option>
                      {SALURAN.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{g.kabkota || '—'}</td>
                  <td>{g.provinsi}</td>
                  <td>{counts.get(g.kode) || 0}</td>
                  <td>
                    <label className="switch">
                      <input type="checkbox" checked={g.aktif} onChange={(e) => onToggle(g.kode, e.target.checked)} />
                      {g.aktif ? 'Aktif' : 'Nonaktif'}
                    </label>
                  </td>
                  <td className="act">
                    <button className="btn ghost sm" onClick={() => onDelete(g.kode)}>
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

// ───────────────────────── Ekspor ─────────────────────────

function EksporTab({ data, busy, onDownload, onSaveBaj }: { data: AppData; busy: boolean; onDownload: (u: string) => void; onSaveBaj: (b: { kabkota: string; provinsi: string; tempat: string; tanggal: string }) => Promise<void> }) {
  const saved = data.settings.baj || { kabkota: '', provinsi: 'Jawa Timur', tempat: '', tanggal: '' };
  const [kode, setKode] = useState('*');
  const [level, setLevel] = useState<LevelKey>('dprd_kab');
  const [baj, setBaj] = useState(saved);
  const [rLevel, setRLevel] = useState('');
  const dirty = (['kabkota', 'provinsi', 'tempat', 'tanggal'] as const).some((k) => baj[k] !== saved[k]);

  const n = useMemo(() => data.submissions.filter((s) => (kode === '*' || s.kodeGrup === kode) && s.level === level).length, [data.submissions, kode, level]);

  return (
    <>
      <div className="card">
        <h2>BAJ-1 · Berita Acara Penjaringan</h2>
        <p className="sub">
          Isian di bawah dipakai pada paragraf pembuka BAJ-1 (hari, tanggal, bulan, tahun, tempat, nama DPD, provinsi). Tabel daftar BCAD terisi otomatis dari usulan yang masuk, urut per dapil.
        </p>
        <div className="grid2">
          <div className="field">
            <label>Nama DPD (kabupaten/kota)</label>
            <input type="text" value={baj.kabkota} onChange={(e) => setBaj({ ...baj, kabkota: e.target.value })} placeholder="Mis. Bangkalan" />
          </div>
          <div className="field">
            <label>Provinsi</label>
            <input type="text" value={baj.provinsi} onChange={(e) => setBaj({ ...baj, provinsi: e.target.value })} placeholder="Jawa Timur" />
          </div>
          <div className="field">
            <label>Tempat pelaksanaan</label>
            <input type="text" value={baj.tempat} onChange={(e) => setBaj({ ...baj, tempat: e.target.value })} placeholder="Mis. Kantor DPD PKS Bangkalan" />
          </div>
          <div className="field">
            <label>Tanggal pelaksanaan</label>
            <input type="date" value={baj.tanggal} onChange={(e) => setBaj({ ...baj, tanggal: e.target.value })} />
          </div>
          <div className="field">
            <label>Usulan dari</label>
            <select value={kode} onChange={(e) => setKode(e.target.value)}>
              <option value="*">Semua grup / jalur</option>
              {data.groups.map((g) => (
                <option key={g.kode} value={g.kode}>
                  {g.kode} · {g.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Tingkat</label>
            <select value={level} onChange={(e) => setLevel(e.target.value as LevelKey)}>
              {LEVELS.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn ghost" disabled={busy || !dirty} onClick={() => onSaveBaj(baj)}>
            Simpan isian
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={async () => {
              if (dirty) await onSaveBaj(baj);
              onDownload(`/api/admin/export/baj1?${new URLSearchParams({ kode, level })}`);
            }}
          >
            Unduh BAJ-1 (.docx) · {n} BCAD
          </button>
        </div>
      </div>

      <div className="card">
        <h2>Rekap Excel &amp; FJ-1</h2>
        <p className="sub">Rekap memakai urutan kolom yang sama dengan sheet “Rekap Data BCAD”. FJ-1 per kandidat juga bisa diunduh dari tab Usulan.</p>
        <div className="toolbar">
          <select value={rLevel} onChange={(e) => setRLevel(e.target.value)} aria-label="Tingkat">
            <option value="">Semua tingkat</option>
            {LEVELS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </select>
          <button className="btn ghost" disabled={busy} onClick={() => onDownload(`/api/admin/export/rekap${rLevel ? `?level=${rLevel}` : ''}`)}>
            Unduh Rekap (.xlsx)
          </button>
          <button className="btn ghost" disabled={busy} onClick={() => onDownload(`/api/admin/export/fj1${rLevel ? `?level=${rLevel}` : ''}`)}>
            Unduh semua FJ-1 (.zip)
          </button>
        </div>
      </div>
    </>
  );
}
