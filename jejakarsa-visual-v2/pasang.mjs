import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = process.cwd();
const source = join(dirname(fileURLToPath(import.meta.url)), 'patch');
const required = ['package.json', 'app/globals.css', 'app/opportunities/[slug]/page.tsx', 'app/kisah-juara/[slug]/page.tsx'];
const read = p => readFileSync(p, 'utf8');
const fail = message => { console.error(message); process.exit(1); };
if (required.some(p => !existsSync(resolve(root,p)))) fail('Jalankan dari root proyek Jejakarsa (sejajar package.json). Tidak ada file diubah.');
const globals = read(resolve(root, 'app/globals.css'));
if (!['.main-content', '.main-column', '.topbar'].every(x => globals.includes(x))) fail('Struktur CSS global berbeda. Tidak ada file diubah.');
if (!read(resolve(root, required[2])).includes('opportunity-detail-page') || !read(resolve(root, required[3])).includes('kj-detail-page')) fail('Struktur halaman detail berbeda. Tidak ada file diubah.');
const start = '/* JEJAKARSA_VISUAL_V2_START */';
const end = '/* JEJAKARSA_VISUAL_V2_END */';
const block = read(join(source,'ruang-baca.css')).trim();
const hasStart = globals.includes(start), hasEnd = globals.includes(end);
if (hasStart !== hasEnd || (hasStart && (globals.split(start).length !== 2 || globals.split(end).length !== 2 || globals.indexOf(end) < globals.indexOf(start)))) fail('Penanda patch global tidak utuh. Tidak ada file diubah.');
const nextGlobals = hasStart ? globals.slice(0, globals.indexOf(start)) + block + globals.slice(globals.indexOf(end)+end.length) : globals + (globals.endsWith('\n') ? '\n' : '\n\n') + block + '\n';
const edits = new Map([['app/globals.css',nextGlobals]]);
for (const [route,css] of [['opportunities','detail-lomba.css'],['kisah-juara','detail-kisah.css']]) {
  const dir = `app/${route}/[slug]`;
  edits.set(`${dir}/${css}`,read(join(source,dir,css)));
  const layout = `${dir}/layout.tsx`;
  const file = resolve(root,layout);
  if (!existsSync(file)) edits.set(layout,read(join(source,layout)));
  else {
    const old = read(file);
    if (!old.includes(`./${css}`)) {
      // Do not replace a custom layout or move a client directive.
      const directive = /^(?:\uFEFF)?\s*(['"]use (?:client|server)['"];?\s*)/.exec(old);
      const at = directive ? directive[0].length : 0;
      edits.set(layout,old.slice(0,at) + `\nimport "./${css}";\n` + old.slice(at));
    }
  }
}
const changed = [...edits].filter(([p,content]) => !existsSync(resolve(root,p)) || read(resolve(root,p)) !== content);
if (!changed.length) { console.log('Patch sudah terpasang. Tidak ada perubahan tambahan.'); process.exit(0); }
const backup = resolve(root,'.jejakarsa-visual-backup',new Date().toISOString().replace(/[:.]/g,'-'));
const created = [];
for (const [p] of changed) {
  const file = resolve(root,p);
  if (existsSync(file)) { const target = join(backup,p); mkdirSync(dirname(target),{recursive:true}); copyFileSync(file,target); }
  else created.push(p);
}
mkdirSync(backup,{recursive:true});
writeFileSync(join(backup,'manifest.json'),JSON.stringify({files:changed.map(([p])=>p),created},null,2)+'\n');
try {
  for (const [p,content] of changed) { const file=resolve(root,p); mkdirSync(dirname(file),{recursive:true}); writeFileSync(file,content,'utf8'); console.log('OK:',p); }
} catch (error) { console.error('Pemasangan terhenti. Gunakan pulihkan.mjs dengan folder backup:', backup); throw error; }
console.log('Backup:',backup);
console.log('Selesai. Jalankan npm run dev dan periksa tampilan.');
