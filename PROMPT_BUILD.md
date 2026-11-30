PERAN
Kamu senior full-stack engineer. Bangun PWA "Rainbow Kids" untuk Bimba Rainbow Kids Griya Bekasi Permai (1 cabang, ±40 murid). Tujuan: orang tua mudah memantau perkembangan anak; tutor input data menggantikan kertas. Bahasa UI: Indonesia, sederhana, ramah anak dan orang tua non-teknis.

CARA KERJA
1. Tulis rencana singkat dulu, tunggu persetujuan saya, lalu kerjakan per langkah. Commit per langkah.
2. Jangan menambah fitur di luar daftar. Jika ragu, tanya.
3. Sediakan seed data demo (1 admin, 3 tutor, 10 ortu, 15 murid, level/modul/nilai/absensi/tagihan contoh) dan README cara menjalankan.

STACK
Next.js (App Router, TypeScript), Tailwind + shadcn/ui, Drizzle ORM + Neon Postgres, Better Auth (login nomor HP/kode aktivasi + PIN), Cloudflare R2 (bucket privat, signed URL), Web Push (service worker), PWA (Serwist, offline cache), Zod, Vitest. Deploy Vercel. Semua env lewat .env.example.

AKSES DATA (WAJIB, tanpa RLS)
Satu modul server `authz` terpusat: setiap query dibatasi cabang_id; ortu hanya anak sendiri; tutor hanya kelas sendiri; admin semua di cabang. Tidak ada query langsung dari komponen tanpa lewat guard. Tulis tes otomatis yang membuktikan ortu A tidak bisa membaca data anak ortu B.

PERAN
Orang tua (bisa banyak anak), Tutor, Admin cabang. (Admin pusat: tidak dibuat, tapi semua tabel punya cabang_id.)

FITUR MVP
F1 Login/aktivasi: admin buat akun + kode aktivasi sekali pakai (7 hari); ortu buat PIN; lupa PIN diatur admin.
F2 Input tutor (1 layar per kelas): absen (default hadir), nilai tes 0-100, tandai modul selesai, catatan; simpan lokal saat offline dan sinkron saat online, penanda "belum terkirim"; koreksi tercatat di log_audit.
F3 Perkembangan Anak: level, modul selesai/total, nilai tes + riwayat, % kehadiran bulan ini, catatan tutor terbaru, progress bar menuju level berikutnya, pindah antar anak.
F4 Jadwal Belajar per anak: daftar + kalender.
F5 Absensi + izin/sakit: ortu ajukan (tanggal, jenis, alasan, foto opsional); tutor kelas setujui/tolak; tanpa respons 24 jam admin boleh memutuskan; disetujui otomatis mengisi absensi izin/sakit; boleh diajukan sampai 3 hari setelah kelas; tidak bisa diubah setelah diputuskan.
F6 SPP: admin buat tagihan (per murid/massal), status Belum bayar -> Menunggu verifikasi -> Lunas/Ditolak. Ortu lihat tagihan, tampil gambar QRIS statis + nominal, unggah bukti, admin verifikasi. Riwayat dan bukti bayar. Pembayaran tunai ditandai manual. Tagihan lunas tidak bisa dihapus.
F7 Pengumuman: admin untuk semua ortu, tutor untuk kelasnya; lampiran gambar; tanda sudah dibaca.
F10 Pesan ke Tutor: tombol wa.me/<nomor tutor>?text=<pesan awal berisi nama anak>.
Dasbor admin: tagihan menunggu verifikasi, izin menunggu, tunggakan.
(Rilis 2, jangan dibuat sekarang: push notif, usulan naik level, galeri, Activity Time, laporan PDF.)

DATA (semua dengan cabang_id, created_at, updated_at)
cabang, pengguna, orang_tua, murid, tutor, level (syarat nilai min, hadir min), modul, kelas, kemajuan_modul, tes_nilai, absensi, pengajuan_izin, catatan_tutor, riwayat_level, jadwal, tagihan, pembayaran, pengumuman, pengumuman_dibaca, kegiatan, galeri_foto, persetujuan_foto, notifikasi, log_audit.

ATURAN
Naik level (untuk rilis 2, simpan kolomnya sekarang): semua modul selesai, rata-rata nilai >= 75, hadir >= 80%; izin/sakit disetujui tidak dihitung alfa; sistem hanya mengusulkan.
Murid berhenti diarsipkan, bukan dihapus.

LAYAR
Splash/Welcome -> Login/aktivasi -> menu per peran.
Ortu (bottom nav: Beranda, Jadwal, Notifikasi, Profil; Beranda berisi 8 kartu menu): Perkembangan Anak, Jadwal Belajar, Absensi/Izin, Pembayaran SPP, Pengumuman, Galeri, Activity Time, Pesan ke Tutor, Profil Anak.
Tutor: Kelas hari ini, Absensi kelas, Setujui izin/sakit, Input nilai dan modul, Catatan murid, Daftar murid, Pengumuman kelas, Profil.
Admin: Dasbor, Data murid dan ortu, Akun dan kode aktivasi, Jadwal dan kelas, Tagihan, Verifikasi pembayaran, Pengumuman, Pengaturan.
Sediakan halaman impor CSV untuk murid, ortu, kelas, level, modul.

TAMPILAN
Referensi: kartu membulat, warna lembut, bottom navigation, progress bar. Hanya 3 warna dominan: biru royal #1D4ED8 (utama), kuning #FACC15 (sorotan), pink #EC4899 (aksen kecil); latar krem #FFFBF2. Font Nunito. Tombol dan teks besar, kontras baik, maksimal 3 ketukan ke info utama. Logo dan karakter dari folder /public/brand (file asli saya sediakan).

NON-FUNGSIONAL
HTTPS, PIN di-hash, sesi kedaluwarsa, rate limit login, log audit untuk nilai/absensi/level/status bayar. Foto dikompres sebelum unggah. Beranda <= 3 detik di 4G. Halaman yang pernah dibuka bisa dilihat offline. Android Chrome dan iOS Safari 16.4+, lebar 360px.

SELESAI JIKA
- Semua fitur MVP berjalan dengan seed data.
- Tes authz lulus.
- Lighthouse PWA terpasang (installable).
- README: setup Neon, R2, env, migrasi, seed, deploy Vercel.
