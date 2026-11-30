# Rainbow Kids

PWA (dipakai terutama di HP, ada tombol "Pasang aplikasi" di halaman login) untuk Bimba Rainbow Kids Griya Bekasi Permai: orang tua memantau perkembangan anak, tutor input data, admin mengelola SPP.
PRD lengkap ada di Claude Docs (lihat riwayat proyek); prompt awal ada di `PROMPT_BUILD.md`.

Stack: Next.js 16 (App Router), Tailwind 4, Drizzle ORM, Postgres (Neon di produksi, PGlite lokal), login nomor HP + PIN 6 angka (jose + bcryptjs).

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local     # DATABASE_URL boleh kosong -> database lokal PGlite di .data/
npm run db:migrate
npm run db:seed                # data demo, PIN semua akun: 123456
npm run dev
```

Login: orang tua memakai **nama anak** + PIN; guru/admin memakai **nama** + PIN (tab "Guru & Admin").
Akun baru: PIN awal `123456`, PIN cadangan `67890`; wajib ganti PIN saat pertama masuk. Admin bisa mengatur/reset PIN di menu Akun.
Akun demo (PIN 123456): admin "Bu Sari", guru "Kak Dimas", orang tua "Aisyah".

## Tes

```bash
npm test          # 17 tes aturan akses & alur bisnis (PGlite in-memory)
npm run typecheck
```

## Produksi (Neon + Vercel)

1. Buat project Neon, isi `DATABASE_URL` (pooled connection string) dan `SESSION_SECRET` (`openssl rand -base64 32`) di env Vercel.
2. Jalankan `DATABASE_URL=... npm run db:migrate` sekali. Jangan jalankan `db:seed` di data asli.
3. Ganti `public/qris.svg` dengan gambar QRIS bimbel (atau isi `cabang.qris_url`), dan ganti logo di `public/brand/` bila perlu.
4. **Penyimpanan bukti bayar:** saat ini file disimpan di folder `storage/` (cocok untuk server sendiri/VPS). Di Vercel disk bersifat sementara, jadi sebelum produksi di Vercel ganti ke Cloudflare R2 / Vercel Blob (satu tempat: `buktiAction` di `src/app/actions.ts` dan route `src/app/api/bukti`).

## Keamanan akses data

Tidak memakai RLS. Semua akses lewat `src/lib/data.ts`, yang membatasi query per cabang, per peran, dan per relasi
(ortu -> anak sendiri, tutor -> murid di kelasnya). `src/lib/authz.test.ts` membuktikan batas-batas ini.

## Belum dibuat (rilis 2/3 di PRD)

Notifikasi push, antrean input tutor saat offline, usulan naik level otomatis, galeri, Activity Time, laporan PDF, QRIS dinamis.

## Deploy

Alamat production: https://rainbow-kids-one.vercel.app

Vercel: production branch `main`. Env wajib: `DATABASE_URL` (Neon pooled), `SESSION_SECRET`; `BLOB_READ_WRITE_TOKEN` otomatis dari Vercel Blob.

Ikon 3D: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (lisensi MIT), disimpan di `public/ikon`.
Server Vercel di region `sin1` (Singapura, dekat database Neon) lewat `vercel.json`.

## Pengaturan khusus pemilik

- `PIN_CADANGAN` (Vercel → Environment Variables): PIN pemilik untuk masuk "mode cek" (hanya lihat) ke akun guru/anak mana pun. Tidak tampil di aplikasi. Bila kosong, PIN-nya `67890`.
- `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`: kunci notifikasi HP (Web Push). Sudah terpasang di Vercel.

## Peran

- **Guru**: mengajar, lalu merekap perkembangan belajar (nilai, modul, catatan) dan kehadiran di kelasnya. Menu Rekap + unduh Excel.
- **Admin**: merekap administrasi (murid, SPP, akun, pengaturan) dan bisa mengakses semua menu.
- **Orang tua**: masuk dengan memilih kelas lalu nama anak.
