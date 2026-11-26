import { existsSync, readFileSync, copyFileSync, unlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
const root=process.cwd();
if (!existsSync(join(root,'package.json')) || !process.argv[2]) { console.error('Dari root proyek: node jejakarsa-visual-v2/pulihkan.mjs .jejakarsa-visual-backup/NAMA-FOLDER'); process.exit(1); }
const backup=resolve(root,process.argv[2]);
const manifest=JSON.parse(readFileSync(join(backup,'manifest.json'),'utf8'));
const allowed=new Set(['app/globals.css','app/opportunities/[slug]/detail-lomba.css','app/opportunities/[slug]/layout.tsx','app/kisah-juara/[slug]/detail-kisah.css','app/kisah-juara/[slug]/layout.tsx']);
if (!Array.isArray(manifest.files) || !Array.isArray(manifest.created) || ![...manifest.files,...manifest.created].every(p=>allowed.has(p))) throw Error('Manifest tidak valid.');
for(const p of manifest.files) if(!manifest.created.includes(p)&&!existsSync(join(backup,p))) throw Error('Backup tidak lengkap: '+p);
for(const p of manifest.files) { const file=join(root,p); if(manifest.created.includes(p)){if(existsSync(file))unlinkSync(file);}else copyFileSync(join(backup,p),file); console.log('Pulih:',p); }
