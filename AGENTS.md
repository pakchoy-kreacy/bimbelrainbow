<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UI text casing
Rules live in `ui-casing.json`. Semua teks UI (tombol, judul, heading, tab, menu, label, placeholder) memakai Sentence case
dalam Bahasa Indonesia: hanya huruf pertama besar, misalnya "Jadwal belajar", "Bayar SPP", "Simpan absensi".
Nama di `names` (Rainbow Kids, SPP, PIN, QRIS, WhatsApp, Excel, Activity Time) tetap seperti aslinya.
Kalimat penuh (pesan, keterangan) memakai tanda baca normal; tombol dan judul tanpa titik.
Data pengguna (nama kelas, nama anak) tidak diubah.
