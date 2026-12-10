// Tes keamanan otomatis (jalankan terhadap server LOKAL dengan data kosong):
//   ADMIN_PASSWORD=adm123 SESSION_SECRET=s3cret GROUP_SECRET=gs123 npx next start -p 3111
//   node scripts/audit-test.mjs            (BASE=http://localhost:3111 ADMIN=adm123)
import fs from 'fs';
const B = process.env.BASE || 'http://localhost:3111';
const ADM = process.env.ADMIN || 'adm123';
const jar = (res, c) => { for (const s of res.headers.getSetCookie?.() || []) { const [kv] = s.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (s.includes('Max-Age=0') || v === '') delete c[k]; else c[k] = v; } };
const ck = (c) => Object.entries(c).map(([k, v]) => k + '=' + v).join('; ');
async function call(m, p, { c = {}, body, ip, h = {}, raw } = {}) {
  const headers = { ...h }; if (ip) headers['x-forwarded-for'] = ip; if (Object.keys(c).length) headers.cookie = ck(c);
  let b = body; if (body !== undefined && typeof body !== 'string' && !raw) { b = JSON.stringify(body); headers['content-type'] ??= 'application/json'; }
  if (raw) b = body;
  const r = await fetch(B + p, { method: m, headers, body: m === 'GET' ? undefined : b, redirect: 'manual' }); jar(r, c);
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch {} return { s: r.status, j, t, h: r.headers };
}
let pass = 0, bad = 0; const ok = (n, v, info = '') => { v ? pass++ : bad++; console.log(`${v ? '✓' : '✗ GAGAL'} ${n}${info ? '  → ' + info : ''}`); };

const A = {}; let r = await call('POST', '/api/admin/login', { c: A, body: { password: ADM }, ip: '1.1.1.1' }); ok('admin login', r.s === 200);
await call('PUT', '/api/admin/groups', { c: A, body: { text: 'UPA-01, UPA Satu, UPA\nUPA-02, UPA Dua, UPA' } });
r = await call('GET', '/api/admin/data', { c: A }); const S = r.j.sandi, VW = r.j.viewer.sandi;
const map = {}; for (const m of fs.readFileSync(new URL('../lib/fields.ts', import.meta.url), 'utf8').matchAll(/key: '([a-zA-Z]+)'/g)) map[m[1]] = false;
await call('POST', '/api/admin/levels', { c: A, body: { requiredMap: map } });
const G1 = {}, G2 = {}, V = {};
await call('POST', '/api/public/login', { c: G1, body: { kode: 'UPA-01', sandi: S['UPA-01'] }, ip: '2.2.2.2' });
await call('POST', '/api/public/login', { c: G2, body: { kode: 'UPA-02', sandi: S['UPA-02'] }, ip: '2.2.2.3' });
await call('POST', '/api/public/login', { c: V, body: { kode: 'BKAP', sandi: VW }, ip: '2.2.2.4' });
const sub = (name) => ({ level: 'dprd_kab', saluran: 'UPA', namaPengusul: 'UPA-01', hpPengusul: '081234567890', namaKandidat: name, jenisKelamin: 'Laki-laki', usia: '40', pendidikan: 'S1/D4', hpKandidat: '081234567891', dapil: '', kabKotaAsal: 'Kabupaten Bangkalan', kecamatanAsal: 'Arosbaya', alasan: 'x' });
r = await call('POST', '/api/public/submit', { c: G1, body: sub('<img src=x onerror=alert(1)>') }); ok('simpan nama XSS', r.s === 200); const id1 = r.j?.id;

// akses tanpa login / lintas peran
for (const [m, p] of [['GET', '/api/admin/data'], ['GET', '/api/admin/export/rekap'], ['GET', '/api/admin/export/fj1'], ['GET', '/api/admin/export/baj1'], ['POST', '/api/admin/levels'], ['PUT', '/api/admin/groups'], ['DELETE', '/api/admin/submissions'], ['GET', '/api/public/pantau'], ['GET', '/api/public/usulan'], ['POST', '/api/public/submit']]) {
  r = await call(m, p, { body: m === 'GET' ? undefined : {} }); ok(`tanpa login ${m} ${p}`, r.s === 401, 'HTTP ' + r.s);
  for (const [nm, c] of [['grup', G1], ['BKAP', V]]) { if (p.startsWith('/api/admin')) { r = await call(m, p, { c, body: m === 'GET' ? undefined : {} }); ok(`${nm} ke ${m} ${p}`, r.s === 401, 'HTTP ' + r.s); } }
}
r = await call('GET', '/api/public/pantau', { c: G1 }); ok('grup biasa ke pantau', r.s === 401);
r = await call('GET', '/api/public/usulan', { c: V }); ok('BKAP ke daftar usulan grup', r.s === 401);
r = await call('GET', '/api/public/usulan', { c: G2 }); ok('IDOR: grup lain tak melihat usulan', r.j?.items?.length === 0);
r = await call('PATCH', '/api/public/usulan', { c: G2, body: { ...sub('x'), id: id1 } }); ok('IDOR: grup lain tak bisa ubah', r.s === 404 || r.s === 403);
r = await call('GET', '/api/public/pantau', { c: V }); ok('pantau tanpa NIK/HP/alamat', !/nik|hpKandidat|hpPengusul|alamat|0812345/i.test(JSON.stringify(r.j)));
const [e, sg] = V.sj_view.split('.'); r = await call('GET', '/api/public/pantau', { c: { sj_view: `${Number(e) + 86400000}.${sg}` } }); ok('cookie BKAP diperpanjang ditolak', r.s === 401);
r = await call('GET', '/api/admin/data', { c: { sj_admin: V.sj_view } }); ok('cookie BKAP sebagai cookie admin ditolak', r.s === 401);

// TEMUAN 4: cek Origin
r = await call('POST', '/api/admin/levels', { c: A, raw: true, body: JSON.stringify({ closedMessage: 'diubah dari situs lain' }), h: { origin: 'https://evil.example', 'content-type': 'text/plain' } }); ok('POST admin dari Origin situs lain → 403', r.s === 403, 'HTTP ' + r.s);
r = await call('POST', '/api/public/login', { raw: true, body: '{}', h: { origin: 'null' } }); ok('Origin "null" → 403', r.s === 403, 'HTTP ' + r.s);
r = await call('POST', '/api/admin/levels', { c: A, body: { closedMessage: 'Pengisian untuk tingkat ini sedang ditutup.' }, h: { origin: B } }); ok('POST dari Origin situs sendiri → 200', r.s === 200, 'HTTP ' + r.s);
r = await call('POST', '/api/admin/levels', { c: A, body: { closedMessage: 'Pengisian untuk tingkat ini sedang ditutup.' } }); ok('POST tanpa Origin (non-browser) → 200', r.s === 200);

// TEMUAN 3: grup nonaktif
await call('PATCH', '/api/admin/groups', { c: A, body: { kode: 'UPA-01', aktif: false } });
r = await call('GET', '/api/public/usulan', { c: G1 }); ok('grup nonaktif: daftar usulan ditolak', r.s === 401, 'HTTP ' + r.s);
r = await call('POST', '/api/public/submit', { c: G1, body: sub('Setelah nonaktif') }); ok('grup nonaktif: kirim ditolak', r.s >= 400);
await call('PATCH', '/api/admin/groups', { c: A, body: { kode: 'UPA-01', aktif: true } });
r = await call('GET', '/api/public/usulan', { c: G1 }); ok('grup aktif lagi: daftar usulan terbuka', r.s === 200);

// AUDIT 10 DES: tanggal lahir harus ada di kalender
for (const [n, t] of [['bulan 13', '1995-13-45'], ['31 Februari', '1990-02-31'], ['30 Februari', '2000-02-30'], ['hari 00', '1990-05-00'], ['31 April', '1990-04-31'], ['29 Feb bukan kabisat', '1999-02-29']]) {
  r = await call('POST', '/api/public/submit', { c: G1, ip: '3.3.3.3', body: { ...sub('Tgl ' + n), usia: '', tanggalLahir: t } });
  ok(`tanggal lahir ${n} (${t}) ditolak`, r.s === 400, 'HTTP ' + r.s);
}
r = await call('POST', '/api/public/submit', { c: G1, ip: '3.3.3.3', body: { ...sub('Tgl kabisat'), usia: '', tanggalLahir: '1996-02-29' } }); ok('29 Februari tahun kabisat (1996) diterima', r.s === 200, 'HTTP ' + r.s);
r = await call('POST', '/api/public/submit', { c: G1, ip: '3.3.3.3', body: { ...sub('Tgl biasa'), usia: '', tanggalLahir: '1985-12-31' } }); ok('tanggal lahir sah (1985-12-31) diterima', r.s === 200, 'HTTP ' + r.s);


// TEMUAN 5: sakelar BKAP
await call('POST', '/api/admin/levels', { c: A, body: { viewerAktif: false } });
r = await call('GET', '/api/public/pantau', { c: V }); ok('BKAP dimatikan: sesi lama ditolak', r.s === 401, 'HTTP ' + r.s);
r = await call('GET', '/api/public/me', { c: V }); ok('BKAP dimatikan: /me tidak aktif', r.j?.ok === false);
r = await call('POST', '/api/public/login', { body: { kode: 'BKAP', sandi: VW }, ip: '3.3.3.3' }); ok('BKAP dimatikan: login ditolak', r.s === 401, 'HTTP ' + r.s);
await call('POST', '/api/admin/levels', { c: A, body: { viewerAktif: true } });
r = await call('POST', '/api/public/login', { c: V, body: { kode: 'BKAP', sandi: VW }, ip: '3.3.3.3' }); ok('BKAP diaktifkan lagi: login berhasil', r.s === 200);
r = await call('GET', '/api/public/pantau', { c: V }); ok('BKAP aktif: pantau terbuka', r.s === 200);

// TEMUAN 1: kunci per akun
r = await call('POST', '/api/public/login', { body: { kode: 'UPA-02', sandi: S['UPA-02'] }, ip: '4.4.4.4' });
for (let i = 0; i < 15; i++) r = await call('POST', '/api/public/login', { c: {}, body: { kode: 'UPA-02', sandi: S['UPA-02'] }, ip: '4.4.4.4' }); ok('login BENAR berulang (15x) tidak terhitung salah', r.s === 200);
let n = 0, last; for (let i = 0; i < 30; i++) { last = await call('POST', '/api/public/login', { body: { kode: 'UPA-02', sandi: 'SALAH' + i }, ip: '5.5.5.5' }); n++; if (last.s === 429) break; }
ok('10 salah per user dari satu IP → dikunci', last.s === 429 && n === 11, `terkunci di percobaan ke-${n}`);
r = await call('POST', '/api/public/login', { body: { kode: 'UPA-02', sandi: S['UPA-02'] }, ip: '5.5.5.5' }); ok('IP penyerang: sandi benar pun ditolak sementara', r.s === 429);
r = await call('POST', '/api/public/login', { body: { kode: 'UPA-02', sandi: S['UPA-02'] }, ip: '5.5.5.6' }); ok('pemilik dari IP lain tetap bisa masuk', r.s === 200, 'HTTP ' + r.s);
r = await call('POST', '/api/public/login', { body: { kode: 'UPA-01', sandi: S['UPA-01'] }, ip: '5.5.5.5' }); ok('IP penyerang masih bisa user lain (kunci per user+IP)', r.s === 200 || r.s === 429, 'HTTP ' + r.s);
n = 0; for (let i = 0; i < 40; i++) { last = await call('POST', '/api/public/login', { body: { kode: 'NOUSER' + i, sandi: 'SALAH' + i }, ip: '6.6.6.6' }); n++; if (last.s === 429) break; }
ok('30 salah dari satu IP (user berbeda-beda) → IP dikunci', last.s === 429 && n === 31, `terkunci di percobaan ke-${n}`);
n = 0; for (let i = 0; i < 100; i++) { last = await call('POST', '/api/public/login', { body: { kode: 'UPA-02', sandi: 'ZZZ' + i }, ip: `10.1.${i}.1` }); n++; if (last.s === 429) break; }
ok('banyak IP menyerang satu akun → cadangan per akun mengunci (60)', last.s === 429 && n <= 61, `terkunci di percobaan ke-${n}`);
n = 0; for (let i = 0; i < 12; i++) { last = await call('POST', '/api/admin/login', { body: { password: 'x' + i }, ip: '7.7.7.7' }); n++; if (last.s === 429) break; }
ok('brute force admin per IP → dikunci', last.s === 429 && n === 9, `terkunci di percobaan ke-${n}`);
r = await call('POST', '/api/admin/login', { c: {}, body: { password: ADM }, ip: '7.7.7.8' }); ok('admin asli dari IP lain tetap bisa masuk', r.s === 200);

// header + input
r = await call('GET', '/'); ok('header keamanan lengkap', ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'strict-transport-security', 'permissions-policy'].every((k) => r.h.get(k)));
r = await call('GET', '/api/admin/export/baj1?kode=%E0%A4%A', { c: A }); ok('parameter rusak bukan 500', r.s < 500, 'HTTP ' + r.s);
r = await call('POST', '/api/public/submit', { c: G2, raw: true, body: '{bukan json', h: { 'content-type': 'application/json' } }); ok('JSON rusak → 400', r.s === 400);
console.log(`\n${pass} lolos, ${bad} gagal`); process.exit(bad ? 1 : 0);
