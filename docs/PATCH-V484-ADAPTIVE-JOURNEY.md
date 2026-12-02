# V4.8.4 — Lembar Jejak adaptif

Baseline: `.jejakarsa-local ALL.zip` (V4.8.3 sudah terintegrasi). Patch ini menggantikan aturan waktu loading Lembar Jejak di Motion V2, bukan sistem utama. Tidak ada perubahan visual CSS, dependensi, SQL, data, konfigurasi, navigasi, atau logika katalog.

## Perilaku
- Router berjalan langsung. Minimum cover 1000 ms dari awal navigasi; fade-out asli 210 ms, cleanup 30 ms berikutnya.
- URL tujuan, konten halaman yang benar-benar terlihat (bukan fallback), hydration AppProvider, serta penyelesaian refresh katalog yang memang sudah dilakukan oleh CatalogRefresh merupakan syarat reveal. Dua frame tambahan memberi waktu untuk commit/layout. Refresh dikaitkan dengan React useTransition; tidak menambah network request.
- Animasi orbit dan garis yang sudah ada terus berulang tanpa restart selama pending. Batas lama 1900 ms dihapus. Watchdog 60 detik hanya melepas overlay pada navigasi macet, bukan menandai proses sukses. Escape/input baru, back/forward, tab tersembunyi, perubahan reduced motion dan unmount mempertahankan pembatalan yang ada.
- Sembilan menu utama mendapat penanda readiness pada root konten; Cari Lomba berada di dalam Suspense; Beranda menunggu rekomendasi siap atau status gagal; Profil/Tersimpan/Bandingkan menunggu pemulihan state. Halaman kosong atau error data yang sudah dirender dihitung selesai agar pesan dapat dibaca.
- Tidak menunggu gambar lazy, font, telemetry, survei, atau aktivitas jaringan latar belakang yang tidak diperlukan untuk menampilkan halaman. Link eksternal, detail, admin, query dalam halaman sama dan back native tetap memakai perilaku lama.

## Instalasi
1. Hentikan dev server; backup/commit pekerjaan lokal. Ekstrak ZIP patch di root `lombahub` (folder yang berisi `package.json`, `app/`, `motion/`), izinkan replace file yang tercantum. Jangan mengekstrak di dalam app/ atau .jejakarsa-local/.
2. `npm run verify` dari root. Jika dependency lokal belum ada, jalankan `npm ci` terlebih dahulu. `npm run dev` untuk uji browser.
3. Uji klik menu cepat; pada DevTools > Network, aktifkan Disable cache dan throttling Slow 3G/custom. Uji Beranda, Kisah Juara, Cari Lomba, Tersimpan, Bandingkan, Profil, tombol pencarian global, mobile, Escape, back, reduced motion. Cek bahwa cover tidak terlepas ketika konten masih fallback atau refresh masih pending. Prefetch Next dapat membuat perpindahan cepat; uji juga dengan cache kosong. Jangan menguji dengan SQL baru.
4. Setelah audit, typecheck, build dan uji browser lokal berhasil, commit/push seperti biasa untuk deploy Vercel.

## Verifikasi dalam lingkungan patch
- 54 audit utama lulus memakai stub framework yang sudah ada dan stub impor react-dom sementara di luar paket (createPortal tidak dipanggil; jika dipanggil stub akan melempar). Audit asli tanpa stub tambahan terhenti karena dependency react-dom tidak terpasang.
- 22 Questionnaire, 13 Monitoring, 18 Motion lulus; audit Motion mencakup controller dan stage dengan clock/DOM/hook/RAF simulasi.
- TypeScript strict untuk motion/journey.ts lulus. Syntax/import lokal tercakup audit utama. Full typecheck, build dan uji browser React/Next nyata tidak dapat dilakukan karena dependency tidak tersedia di lingkungan pengerjaan. Supabase/Vercel tidak diuji.
- Tidak mengklaim kesiapan setiap request jaringan atau runtime produksi sebelum uji lokal.

Rollback: ekstrak ZIP rollback di root yang sama untuk mengembalikan file sumber dan audit yang diubah; hapus dokumen patch ini jika diinginkan. Tidak perlu rollback SQL atau data.
