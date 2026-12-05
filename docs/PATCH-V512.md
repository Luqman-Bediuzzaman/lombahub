# Jejakarsa V5.1.2 — hotfix TypeScript API

Pasang di atas V5.1.1 (root yang mempunyai package.json). Hentikan dev server. Cadangkan atau commit perubahan lokal sebelum overwrite.

- Hilangkan helper table<N>() dan gunakan 41 pemanggilan db().from dengan nama tabel literal. Supabase tetap menggunakan AchievementDatabase.
- Validasi nilai active secara runtime (harus boolean true) sebelum membuat undangan. Tidak ada ignoreBuildErrors, @ts-ignore, any baru atau pelemahan autentikasi.
- Tidak mengubah SQL, env, UI, data, atau dependensi. Jangan jalankan ulang migrasi.

Jalankan `npm run typecheck` lalu `npm run build` jika typecheck lulus. Jika typecheck gagal, jalankan `npx tsc --noEmit --pretty false` dan kirim seluruh pesan error (tanpa secret). Jangan push sebelum build lulus.

Pengujian: 21 kelompok audit simulasi lulus. Schema memenuhi kontrak struktural GenericSchema yang diperiksa dengan TypeScript 5.8.3. SDK Supabase asli 2.119.0 dan Next.js tidak tersedia di lingkungan ini; npm registry gagal DNS. Production build belum terverifikasi.
