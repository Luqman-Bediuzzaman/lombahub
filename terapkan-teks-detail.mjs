// Jalankan sekali dari root proyek: node terapkan-teks-detail.mjs
// Hanya menyunting teks pada pola JSX yang dikenali, bukan mengganti komponen.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
if (!existsSync(resolve(root, 'package.json')) || !existsSync(resolve(root, 'app/opportunities/[slug]/page.tsx'))) {
  console.error('Jalankan dari root proyek Jejakarsa. Tidak ada file yang diubah.');
  process.exit(1);
}
const detailPath = resolve(root, 'components/opportunity-detail-client.tsx');
const evidencePath = resolve(root, 'components/eligibility-panel.tsx');

if (existsSync(detailPath)) {
  const source = readFileSync(detailPath, 'utf8');
  // Hanya label pada baris dengan ikon clock; judul di bagian lain tidak disentuh.
  const pattern = /(<div\s+className=["']side-data-row["']\s*>\s*<span\s*>\s*<Icon\s+name=["']clock["'][^>]*\/\s*>\s*)(Batas pendaftaran|Daftar s\.d\.)(?=\s*<\/span>)/g;
  const matches = [...source.matchAll(pattern)];
  if (matches.length === 1) {
    const next = source.replace(pattern, (_, prefix) => prefix.replace('side-data-row', 'side-data-row side-data-row--deadline') + 'Daftar s.d.');
    if (next !== source) writeFileSync(detailPath, next, 'utf8');
    console.log('OK: label tenggat panel disingkat.');
  } else if (source.includes('side-data-row--deadline') || source.includes('Daftar s.d.')) {
    console.log('OK: label tenggat sudah disingkat.');
  } else {
    console.warn('DILEWATI: pola baris tenggat berbeda. Ubah hanya teks label di baris tenggat menjadi Daftar s.d. secara manual.');
  }
} else {
  console.warn('DILEWATI: components/opportunity-detail-client.tsx tidak ditemukan.');
}

if (existsSync(evidencePath)) {
  const source = readFileSync(evidencePath, 'utf8');
  // Format hanya tanggal pemeriksaan mentah ISO yang benar-benar ditemukan.
  // Jangan menyentuh status, sumber, tanggal tersimpan, atau logika pemeriksaan.
  const raw = /(<div\s+className=["']evidence-foot["']\s*>\s*<span[^>]*>[^{}<>]*\b[Dd]iperiksa\s*)\{check\.requirement\.evidence\.checkedAt\}/g;
  const matches = [...source.matchAll(raw)];
  const helperPath = resolve(root, 'lib/eligibility.ts');
  if (matches.length === 1 && existsSync(helperPath) && /export\s+function\s+formatDate\s*\(/.test(readFileSync(helperPath, 'utf8')) && !source.includes('formatEvidenceDate')) {
    const next = source.replace(raw, (_, prefix) => prefix + '{/^\\d{4}-\\d{2}-\\d{2}$/.test(check.requirement.evidence.checkedAt) && Number.isFinite(Date.parse(check.requirement.evidence.checkedAt)) ? formatEvidenceDate(check.requirement.evidence.checkedAt) : check.requirement.evidence.checkedAt}');
    // Sisipkan import setelah import assessor agar directive (jika ada) tetap pertama.
    const importPattern = /(^import\s+[^;\n]+\s+from\s+["']@\/lib\/eligibility["'];?\s*$)/m;
    if (importPattern.test(next)) {
      const final = next.replace(importPattern, '$1\nimport { formatDate as formatEvidenceDate } from "@/lib/eligibility";');
      writeFileSync(evidencePath, final, 'utf8');
      console.log('OK: tanggal pemeriksaan ISO diformat untuk tampilan.');
    } else console.warn('DILEWATI: import helper berbeda, tanggal tidak diubah.');
  } else {
    console.log('Tanggal pemeriksaan dibiarkan: sudah diformat atau pola JSX berbeda.');
  }
} else console.warn('DILEWATI: components/eligibility-panel.tsx tidak ditemukan.');
