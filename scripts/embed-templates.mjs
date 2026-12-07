// Menanam templat .docx (folder /templates) ke lib/templates.ts sebagai base64,
// supaya tidak bergantung pada akses berkas saat berjalan di Vercel.
// Jalankan ulang setelah mengganti templat:  npm run embed
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const fj1 = readFileSync(path.join(root, 'templates', 'FJ-1_blanko.docx')).toString('base64');
const baj1 = readFileSync(path.join(root, 'templates', 'BAJ-1_blanko.docx')).toString('base64');

const out = `// BERKAS HASIL GENERATE — jangan diedit tangan. Jalankan: npm run embed
export const FJ1_B64 = '${fj1}';
export const BAJ1_B64 = '${baj1}';
`;
writeFileSync(path.join(root, 'lib', 'templates.ts'), out);
console.log('lib/templates.ts ditulis:', Math.round(out.length / 1024), 'KB');
