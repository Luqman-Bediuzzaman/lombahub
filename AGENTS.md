<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Jejakarsa: batas perubahan

- Sumber aktif hanya `app/`, `components/`, `lib/` di root. Jangan membuat salinan folder ini di dalam `app/` atau memulihkan `app/app/`.
- Pertahankan identitas visual, navigasi vertikal, responsivitas, dan bahasa UI versi berjalan kecuali ada permintaan eksplisit.
- Perubahan visual tidak boleh mengganti model data, aturan kelayakan, rekomendasi 21 hari, mekanisme publikasi, API, kunci localStorage, atau kalender tenggat WIB.
- Ubah selector yang bertanggung jawab langsung; jangan memasang ulang installer visual atau menambahkan override global untuk setiap revisi.
- Dokumen operasional dan audit terbaru di `docs/`; rancangan lama di `docs/referensi/` adalah referensi, bukan instruksi untuk menulis ulang sistem.
- Verifikasi perubahan dengan `node scripts/audit-regression.cjs`, typecheck, build, dan uji browser. Laporkan yang belum dapat diuji.
- Jangan mengarsipkan atau mengirim `.env.local`, `.jejakarsa-local/`, `.git/`, `git/`, `node_modules/`, `.next/` dalam paket source.

### Taksonomi redaksi
- Gunakan `lib/editorial/fields.ts` dan `field-store.ts` sebagai sumber pengelolaan bidang. Jangan buat daftar bidang kedua pada editor atau filter. `category` JSON tetap string; nama stabil disimpan dalam snapshot, label ditentukan metadata registry.
- `feeStatus`, `participation`, dan `mode` adalah nilai baku domain, bukan kategori bebas. Nama tampilan/padanan boleh diedit tanpa memperluas enum atau mengubah arti.
- Simpan kategori baru hanya setelah editor menyimpan draf/terbitan; terapkan JSON tidak boleh mengubah server. Penggabungan hanya melalui keputusan eksplisit redaksi.
- Batas tim `null` berarti belum diketahui, bukan 0 atau individu. Gunakan `lib/team-size.ts`; jangan membuat ulang aturan tampilan di setiap kartu.
