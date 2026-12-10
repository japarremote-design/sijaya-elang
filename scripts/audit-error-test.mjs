// Uji: error GitHub tidak bocor ke klien.
//   Jalankan server dengan GitHub SENGAJA salah, lalu:
//   GITHUB_TOKEN=salah GITHUB_REPO=tidak/ada npx next start -p 3112
//   BASE=http://localhost:3112 node scripts/audit-error-test.mjs
const B = process.env.BASE || 'http://localhost:3112';
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? '✓' : '✗'} ${n}${i ? '  → ' + i : ''}`); };
for (const p of ['/api/public/config', '/api/public/me']) {
  const r = await fetch(B + p); const t = await r.text();
  ok(`${p}: tidak ada detail GitHub/jalur/token di pesan error`, !/GitHub (baca|tulis)|api\.github|Bad credentials|Not Found|ghp_|github_pat|documentation_url|repos\//i.test(t), `HTTP ${r.status} ${t.slice(0, 120)}`);
}
process.exit(bad ? 1 : 0);
