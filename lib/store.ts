import { promises as fs } from 'fs';
import path from 'path';
import { AppData, emptyData, Group } from './types';
import { FIELD_KEYS } from './fields';
import { SALURAN } from './constants';

/**
 * Penyimpanan data.json.
 * - Produksi (Vercel): GitHub Contents API (GITHUB_TOKEN + GITHUB_REPO).
 * - Lokal (tanpa env GitHub, bukan di Vercel): file .data/data.json untuk uji coba.
 */

const GH_TOKEN = () => process.env.GITHUB_TOKEN || '';
const GH_REPO = () => process.env.GITHUB_REPO || '';
const GH_BRANCH = () => process.env.GITHUB_BRANCH || 'main';
const GH_PATH = () => process.env.GITHUB_DATA_PATH || 'data.json';

const useGithub = () => !!(GH_TOKEN() && GH_REPO());

export function backendName() {
  return useGithub() ? 'github' : 'local';
}

function ghHeaders(extra: Record<string, string> = {}) {
  return {
    Authorization: `Bearer ${GH_TOKEN()}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'sijaya-elang',
    ...extra,
  };
}

const GH_API = () => (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/$/, '');
const ghUrl = () => `${GH_API()}/repos/${GH_REPO()}/contents/${GH_PATH().split('/').map(encodeURIComponent).join('/')}`;

function cleanRequired(v: any): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (v && typeof v === 'object') for (const k of FIELD_KEYS) if (typeof v[k] === 'boolean') out[k] = v[k];
  return out;
}

function dapilOf(raw: any, k: 'dpr_ri' | 'dprd_prov' | 'dprd_kab', base: AppData): string[] {
  const v = raw?.settings?.dapil?.[k];
  return Array.isArray(v) ? v.map((x: any) => String(x)) : base.settings.dapil[k];
}

function normalize(raw: any): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== 'object') raw = {};
  const groups: Group[] = Array.isArray(raw.groups) ? [...raw.groups] : [];
  // Sekali saja: satu user untuk tiap jalur (grup yang sudah ada tidak diubah).
  const seeded = raw?.settings?.jalurUsers === true;
  if (!seeded) {
    for (const j of SALURAN) {
      const kode = j.toUpperCase().replace(/[^A-Z0-9]+/g, '-');
      if (groups.some((g: Group) => g.kode === kode)) continue;
      groups.push({ kode, nama: `Jalur ${j}`, saluran: j, kabkota: '', provinsi: 'Jawa Timur', aktif: true });
    }
  }
  return {
    version: 1,
    settings: {
      jalurUsers: true,
      viewerAktif: raw?.settings?.viewerAktif !== false,
      levels: {
        dpr_ri: { open: raw?.settings?.levels?.dpr_ri?.open !== false },
        dprd_prov: { open: raw?.settings?.levels?.dprd_prov?.open !== false },
        dprd_kab: { open: raw?.settings?.levels?.dprd_kab?.open !== false },
      },
      closedMessage: typeof raw?.settings?.closedMessage === 'string' ? raw.settings.closedMessage : base.settings.closedMessage,
      baj: {
        kabkota: String(raw?.settings?.baj?.kabkota ?? ''),
        provinsi: String(raw?.settings?.baj?.provinsi ?? base.settings.baj!.provinsi),
        tempat: String(raw?.settings?.baj?.tempat ?? ''),
        tanggal: String(raw?.settings?.baj?.tanggal ?? ''),
      },
      saluranAktif: (() => {
        const v = raw?.settings?.saluranAktif;
        if (!Array.isArray(v)) return [...SALURAN];
        const ok = SALURAN.filter((j) => v.includes(j));
        return ok.length ? ok : [...SALURAN];
      })(),
      requiredSet: raw?.settings?.requiredSet === true,
      required: raw?.settings?.requiredSet === true ? { ...base.settings.required, ...cleanRequired(raw?.settings?.required) } : { ...base.settings.required },
      dapil: {
        dpr_ri: dapilOf(raw, 'dpr_ri', base),
        dprd_prov: dapilOf(raw, 'dprd_prov', base),
        dprd_kab: dapilOf(raw, 'dprd_kab', base),
      },
    },
    groups,
    log: Array.isArray(raw.log) ? raw.log.filter((e: any) => e && typeof e.at === 'string' && typeof e.aksi === 'string').slice(-1500) : [],
    submissions: Array.isArray(raw.submissions) ? raw.submissions : [],
  };
}

interface Snapshot {
  data: AppData;
  sha?: string; // hanya GitHub
}

/** Detail error GitHub hanya masuk log server; klien cukup menerima pesan umum. */
function ghError(aksi: string, status: number, body: string) {
  console.error(`[store] GitHub ${aksi} gagal (${status}): ${body.slice(0, 200)}`);
  return new Error('Penyimpanan data sedang bermasalah. Coba lagi sebentar lagi.');
}

async function readGithub(): Promise<Snapshot> {
  const res = await fetch(`${ghUrl()}?ref=${encodeURIComponent(GH_BRANCH())}`, {
    headers: ghHeaders({ Accept: 'application/vnd.github+json' }),
    cache: 'no-store',
  });
  if (res.status === 404) return { data: normalize({}), sha: undefined };
  if (!res.ok) throw ghError('baca', res.status, await res.text());
  const j: any = await res.json();
  let text: string;
  if (j.content && j.encoding === 'base64') {
    text = Buffer.from(j.content, 'base64').toString('utf8');
  } else {
    // file > 1 MB: ambil mentah
    const raw = await fetch(`${ghUrl()}?ref=${encodeURIComponent(GH_BRANCH())}`, {
      headers: ghHeaders({ Accept: 'application/vnd.github.raw+json' }),
      cache: 'no-store',
    });
    if (!raw.ok) throw ghError('baca mentah', raw.status, '');
    text = await raw.text();
  }
  let parsed: any = null;
  try {
    parsed = text.trim() ? JSON.parse(text) : null;
  } catch {
    console.error('[store] data.json di GitHub bukan JSON yang valid');
    throw new Error('Data tidak bisa dibaca saat ini. Hubungi admin.');
  }
  return { data: normalize(parsed), sha: j.sha };
}

async function writeGithub(data: AppData, sha: string | undefined, message: string) {
  const body: any = {
    message,
    content: Buffer.from(JSON.stringify(data, null, 1), 'utf8').toString('base64'),
    branch: GH_BRANCH(),
  };
  if (sha) body.sha = sha;
  const res = await fetch(ghUrl(), {
    method: 'PUT',
    headers: ghHeaders({ Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (res.status === 409 || res.status === 422) return { conflict: true as const };
  if (!res.ok) throw ghError('tulis', res.status, await res.text());
  return { conflict: false as const };
}

const localFile = () => path.join(process.cwd(), '.data', 'data.json');

async function readLocal(): Promise<Snapshot> {
  if (process.env.VERCEL) {
    throw new Error('GITHUB_TOKEN dan GITHUB_REPO belum diisi di Environment Variables Vercel.');
  }
  try {
    const t = await fs.readFile(localFile(), 'utf8');
    return { data: normalize(JSON.parse(t)) };
  } catch (e: any) {
    if (e?.code === 'ENOENT') return { data: normalize({}) };
    throw e;
  }
}

async function writeLocal(data: AppData) {
  await fs.mkdir(path.dirname(localFile()), { recursive: true });
  await fs.writeFile(localFile(), JSON.stringify(data, null, 1), 'utf8');
}

// Cache baca singkat supaya lonjakan permintaan tidak menghabiskan kuota API GitHub.
let cache: { at: number; snap: Snapshot } | null = null;
const CACHE_MS = 3000;

export async function readData(opts: { fresh?: boolean } = {}): Promise<AppData> {
  if (!opts.fresh && cache && Date.now() - cache.at < CACHE_MS) return cache.snap.data;
  const snap = useGithub() ? await readGithub() : await readLocal();
  cache = { at: Date.now(), snap };
  return snap.data;
}

// Antrean tulis dalam satu instance: urut, tanpa tabrakan di instance yang sama.
let chain: Promise<unknown> = Promise.resolve();

/**
 * Baca - ubah - tulis dengan ulang otomatis bila terjadi tabrakan (sha berubah).
 * `fn` boleh melempar Error untuk membatalkan; nilai kembaliannya diteruskan.
 */
export function mutateData<T>(message: string, fn: (d: AppData) => T | Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const snap = useGithub() ? await readGithub() : await readLocal();
      const result = await fn(snap.data);
      if (useGithub()) {
        const w = await writeGithub(snap.data, snap.sha, message);
        if (w.conflict) {
          await new Promise((r) => setTimeout(r, 150 + Math.random() * 350));
          continue;
        }
      } else {
        await writeLocal(snap.data);
      }
      cache = { at: Date.now(), snap: { data: snap.data } };
      return result;
    }
    throw new Error('Penyimpanan sedang sibuk, coba kirim lagi sebentar lagi.');
  };
  const p = chain.then(run, run);
  chain = p.catch(() => undefined);
  return p;
}
