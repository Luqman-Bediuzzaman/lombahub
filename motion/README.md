# Jejakarsa — Trace & Settle (Motion V1)

Baseline: V4.6 (Monitoring + Questionnaire R2), salinan dari patch terbaru. Ini revisi visual-interaksi, bukan perubahan data, aturan rekomendasi, routing, server, atau autentikasi.

## Konsep
- 140 ms: respons sentuhan, 220 ms: respons perubahan kecil, 240–320 ms: perubahan panel, daftar, konfirmasi dan progres. Lintasan dekoratif Beranda 1 detik sekali per mount; tidak menutup teks.
- Konfirmasi ikon terjadi setelah aria-pressed berubah, bukan hanya klik. Tidak mengirim event monitoring baru.
- Pencarian langsung, tidak ada fake debounce/loading. Pencarian animasikan angka; filter/sort/reset/view animasikan maksimal enam kartu pertama dengan opacity saja. Tidak me-remount kartu untuk menganimasikannya.
- PendingCue memakai useLinkStatus Next.js pada Link tertentu, dan useTransition untuk pencarian global. Indikator visual hanya muncul saat pending nyata dengan jeda visibilitas 160 ms (tanpa menunda navigasi). Prefetch cepat boleh tidak menampilkan indikator. Fallback Suspense Cari Lomba menampilkan rail saat memang belum siap.
- Tidak ada global loading overlay, splash screen, forced page transition, View Transition API eksperimental, timer polling baru atau scroll hijacking. Scroll restoration tetap milik NavigationSession. Perubahan posisi dan ukuran daftar tetap merupakan hasil logika asli.
- prefers-reduced-motion meniadakan efek baru; loading tetap terlihat statis. Hover lift publik diganti outline dan warna. Animasi survei hanya CSS.
- Komponen, helper, CSS dan audit berada di motion/. File integrasi App Router/React yang diperlukan ada di lokasi asli. Admin tidak diberi animasi baru.

## Pemasangan
1. Hentikan dev server, simpan cadangan atau commit perubahan Anda. Ekstrak patch di root lombahub v3 di atas Monitoring & Questionnaire R2.
2. npm run verify (target 54 main + 15 feedback + 13 monitoring + 6 motion, typecheck/build harus lulus).
3. npm run dev. Uji touch, desktop, keyboard, back ke posisi scroll asli, simpan/bandingkan, filter, profil, survei, admin serta consent monitoring. Tidak ada migrasi SQL atau dependency baru. Jangan timpa data SQLite/env.
4. npm run build dan uji produksi sebelum push. Jika memakai konfigurasi user sendiri pada file yang ikut patch, periksa diff terlebih dahulu.

Catatan kecil: pada salinan globals.css yang menjadi baseline, deklarasi `--paper: #f4f1e9` tidak memiliki titik koma sebelum `--surface`. Ini dapat membuat browser menelan deklarasi berikutnya. Periksa file lokal Anda dan jika perlu tambahkan `;` saja setelah nilai warna yang sedang digunakan. globals.css sengaja tidak ditimpa patch untuk menjaga modifikasi palet pribadi.

## Pengujian
- Audit utama 54, feedback 15, monitoring 13, motion 6, total 88 kelompok. Audit utama memakai stub framework, SQLite sebenarnya. Audit motion menggunakan mock DOM/RAF, dengan TypeScript strict untuk cues.ts.
- Chromium 144 standalone lab menggunakan CSS sebenarnya dan helper motion yang ditranspilasi. Uji 1365px, 390px (normal dan reduced motion), search/filter/reset, batas animasi hasil, save/un-save, checklist/progress, pending visual, tidak ada overflow atau error JS di lab. Lab hanya contoh data dan simulasi loading; bukan uji runtime React/Next/Supabase.
- Full Next.js typecheck/build belum diuji di sini; dependensi tidak tersedia offline. Safari/iOS, Android fisik, frame rate perangkat rendah, dan integrasi React sebenarnya perlu uji lokal. Jangan menilai keberhasilan pending jika route sudah diprefetch.

## Referensi desain
- Material Design, Duration & easing: https://m1.material.io/motion/duration-easing.html
- NN/g, Executing UX Animations: https://www.nngroup.com/articles/animation-duration/
- NN/g, The Role of Animation and Motion in UX: https://www.nngroup.com/articles/animation-purpose-ux/
- web.dev, High-performance CSS animations: https://web.dev/articles/animations-guide
- web.dev, Animation and motion accessibility: https://web.dev/learn/accessibility/motion
- Next.js, useLinkStatus: https://nextjs.org/docs/app/api-reference/functions/use-link-status
- MDN, Web Animations API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API

## Rollback
Kembalikan perubahan file integrasi, package.json, dan stub audit ke commit sebelum patch lalu hapus folder motion/ (jangan hapus dahulu saat import masih ada). Database, .env.local dan migrasi tidak perlu disentuh.

# Motion V2 — Lembar Jejak (menggantikan V1)

- Cumulative patch: ekstrak di root lombahub v3 di atas V4.6 Monitoring & Questionnaire R2, atau di atas Trace & Settle V1. Seluruh motion V1 yang masih relevan dipertahankan. Tidak menimpa globals.css, database, env, SQL, atau lockfile.
- Perpindahan antarmenu utama (termasuk CTA yang menggunakan JourneyLink) memakai lembar putih, sapuan bayang, folio berlapis dengan jejak huruf j. yang digambar, dan label tujuan. Navigasi Next tetap dimulai langsung melalui onNavigate; tidak ada preventDefault, setTimeout router, history tambahan, atau network request. Ini adalah transisi dekoratif dengan minimum visibilitas sebelum reveal 320 ms dan fade-out 210 ms, bukan waktu loading yang dipaksakan pada router. Batas maksimum cover sebelum reveal 1900 ms (+240 ms cleanup). Jika rute lambat lebih dari itu, overlay lenyap dan feedback pending asli tetap tersedia pada link yang mendukungnya. Pathname commit bukan jaminan seluruh data/Suspense telah siap. Jangan menyatakan seluruh data sudah dimuat dari perubahan path saja.
- Klik menu yang sama, query dalam halaman sama, detail lomba/kisah, hash, tautan eksternal, admin dan native Back tidak memicu lembar putih. Klik dengan Ctrl/Cmd, tab baru, download tidak memicu onNavigate. NavigationSession / BackLink tidak diubah. Escape/keyboard/pointerdown baru, popstate, tab disembunyikan, perubahan reduced motion, unmount membatalkan cover; tidak mengambil fokus atau memblokir hit target. Jika JavaScript tidak mendukung motion, navigasi asli tetap berjalan.
- Tersimpan: ikon folio dengan check permanen; token visual bergerak ke sidebar Tersimpan yang benar-benar terlihat (desktop), tanda terima singkat dekat tombol. Bandingkan: token dua lembar sejajar dan slot 1–3 pada toolbar. Pada mobile atau sidebar di luar viewport token mengembang/menghilang dekat tombol. Penghapusan menggunakan gerak lokal ke bawah dengan tanda terima, tidak mengirim token masuk. Semua konfirmasi hanya setelah aria-pressed benar-benar berubah, bukan perubahan dari katalog otomatis. Satu receipt aktif, cleanup setelah 1,1 s; tidak menulis state/storage, tidak membuat event analytics baru.
- Search focus: garis aksen menyapu dari kiri. Filter/evidence: sheet unfold pendek. Checklist: drawn check + ring seal + progres asli. Profile: reveal stempel konfirmasi. Bandingkan: tiga slot mengikuti jumlah pilihan yang sudah sah; tidak mengubah aturan limit. Efek reduced motion meniadakan overlay dan token, status asli tetap terlihat. Tidak ada animasi fullscreen saat submit survei/monitoring/admin.
- Lab II HTML adalah simulasi mandiri dari layout/isi dengan CSS dan controller/helper aktual yang ditranspilasi; opsi Lembar Jejak (default produksi), Ink dan Atlas (eksperimen hanya di lab). Latensi 45/950/4000 ms adalah simulasi lab, bukan kode jaringan patch. Mobile nav lab berbeda dari sidebar aplikasi. Tidak memakai data asli.
- Audit: 54 main, 15 feedback, 13 monitoring, 10 motion (92 total). Chromium standalone HTML: 1365px, 390px, 390px reduced motion, route cepat/lambat, batas timeout, Escape, save/compare, batas tiga, search/filter, checklist/profil, overflow dan error JS. Strict tsc pada cues.ts dan journey.ts lulus. Full Next.js/React integration, HMR, Safari/iOS/Android fisik, Supabase/Vercel belum diuji. Jalankan npm run verify lalu npm run dev. Tidak ada dependency baru. Jika pernah mengubah file integrasi sendiri, merge diff dulu. globals.css tetap tidak ditimpa.
- Referensi API: https://nextjs.org/docs/app/api-reference/components/link (onNavigate), https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API, https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion.

# Motion V3 — Refinement (delta setelah Motion II)
- Pasang **di atas Lembar Jejak / Motion II** (bukan pengganti kumulatif untuk V4.6 asli). Hentikan server, backup/commit, ekstrak di root, `npm run verify`, `npm run dev`. Target 54 main + 15 feedback + 13 monitoring + 13 motion = 95 kelompok.
- Loading layar putih dan navigasi JourneyLink/JourneyStage tidak diubah. Animasi masuk Tersimpan/Bandingkan tetap transfer ke menu yang terlihat, atau feedback dekat tombol di mobile. Token memakai ikon bookmark dan timbangan asli. Penghapusan hanya memberi release ring lokal dan pesan, tanpa ikon duplikat yang jatuh.
- Hero empat waypoint benar-benar berada pada tiga endpoint kurva (awal, puncak, lembah, tujuan). 200 ms jeda masuk, 2.41 detik garis, titik terakhir settle 240 ms (total 2.85 s). Konten langsung terbaca; reduced motion menampilkan garis lengkap statis.
- Checklist: per kartu, perayaan 10 partikel terbatas hanya setelah klik centang terakhir yang benar-benar mengubah status; tidak pada hidrasi/refresh, daftar kosong, atau perubahan katalog. Pesan persiapan lengkap tetap terlihat selama seluruh checklist tercapai, bukan klaim pendaftaran selesai. Uncheck menghapus pesan, centang kembali dapat merayakan lagi. Reduced motion: pesan statis tanpa partikel. Tidak mengubah status pendaftaran.
- Footer publik menggunakan kelas sendiri untuk menghindari aturan lama `.site-footer span:nth-child(2)` yang juga dapat menyembunyikan label survei atau kontrol analitik. Empat tautan memakai font 11 px; dua kelompok responsif dan popover tetap terbaca. Footer admin tetap memakai kelas lama.
- Sidebar: Menu utama (Beranda, Kisah Juara, Cari Lomba), Ruang kerja (Tersimpan, Bandingkan), Berbagi (Bagikan Prestasi), Panduan dan profil. Rute, count, dan loading sama. Scroll sidebar tetap tersedia pada layar pendek.
- Bandingkan: tombol hapus diberi outline yang konsisten, pemisah kolom halus, kontras judul aspek pada mobile. Tabel dan limit tiga tidak diubah.
- Profil: empat native select tetap memakai value/onChange asli; CSS `appearance: base-select` + `::picker(select)` mempercantik menu browser yang mendukung, animasi 180–220 ms dan indikator pilihan. Browser lama/Safari yang belum mendukung tetap memakai picker native; tidak ada custom JS listbox, dependency atau perubahan semantik form. Referensi: https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Customizable_select dan https://developer.chrome.com/docs/modern-web-guidance/guides/forms/animated-select-picker.
- Tidak menimpa globals.css atau warna pribadi, database/env/SQL/lockfile, logika survei/monitoring, profil, rekomendasi atau publikasi. Periksa diff integrasi jika Anda memiliki perubahan lokal lain.
- Audit 95/95, strict TS cues/journey, Chromium 144 lab 1365/390 px dan reduced motion (4 waypoint, transfer/release, milestone, native picker, ukuran footer, overflow). Uji tambahan CSS footer memakai globals.css, CSS module survei/monitoring, dan motion.css pada 320/390/1365 px. Lab III memakai data sintetis, bukan runtime React/Next; footer survei/analitik di lab hanya demonstrasi layout, tidak mengirim data. Mobile nav di lab merupakan simulasi, bukan sidebar asli. Full typecheck/build, browser Next.js nyata, Android/iOS fisik belum diuji. Jalankan verify lokal sebelum push.
