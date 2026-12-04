# V5.1.1 — Bagikan Prestasi hotfix

Target: source V5.1 yang sudah dipasang. Ekstrak ZIP ke root proyek.

- Schema TypeScript khusus achievement sesuai achievement/supabase.sql, createClient<AchievementDatabase>, nama tabel bertipe, pemisahan cabang revoke invites/sessions. Tidak menggunakan ignoreBuildErrors atau any untuk menghilangkan error build.
- Tombol kartu publik sejajar ketika dua kolom, tanpa keterangan Formulir belum dibuka. Status gangguan API dibedakan dari formulir yang belum diterbitkan. Dialog dan halaman aktivasi tanpa eyebrow JEJAKARSA / ..., dengan tombol WhatsApp berlogo SVG dan warna hijau. Tidak ada perubahan nomor kontak, data, atau SQL.
- Diagnostik server mencatat nama variabel yang belum diisi atau kode error database, tanpa mencetak nilai key.

## Pengujian lokal sebelum push
1. Stop dev server, ekstrak patch.
2. `npm run typecheck`, kemudian `npm run build`. Jalankan `node achievement/audit.cjs`.
3. `npm run dev`. Buka `/api/achievement`. Respons 200 dengan `individual:null` normal sebelum formulir diterbitkan; 503 menandakan masalah layanan. Periksa terminal.
4. Pastikan `.env.local` berisi JEJAKARSA_DB_URL (URL proyek Supabase, bukan /rest/v1) dan JEJAKARSA_DB_KEY (service_role/secret server-side dari proyek yang sama). Jangan bagikan atau commit key. Pengaturan Vercel tidak otomatis tersedia pada localhost. Restart server setelah mengubah env.
5. Jika tabel tidak ditemukan, periksa proyek SQL Editor sesuai URL, jalankan `select to_regclass('public.jk_achievement_settings'), to_regclass('public.jk_achievement_forms');`. Jika keduanya ada tetapi schema cache PostgREST belum mengenali, `notify pgrst, 'reload schema';` dapat dicoba. Tidak perlu mengulang migrasi bila tabel sudah tersedia. Error izin berarti perlu memeriksa key yang digunakan.
6. Setelah API 200, buka `/admin/review/bagikan-prestasi`, terbitkan formulir dan isi nomor WhatsApp pada Pengaturan. Uji tombol dan dialog.

## QA
20 kelompok audit dengan simulasi API dan validator aktual; strict TypeScript pada schema/model dan rute dengan deklarasi SDK/framework simulasi; fixture CSS Chromium 329/412/768/1024 px tanpa overflow dan tombol desktop sejajar. npm registry tidak dapat dijangkau sehingga full build menggunakan SDK/Next.js asli dan koneksi Supabase aktual belum diuji. Tidak ada klaim deployment berhasil.
