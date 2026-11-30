import Link from "next/link";
import { requireUser } from "@/lib/session";
import { Title } from "@/components/ui";

type Bagian = { judul: string; langkah: React.ReactNode[] };

const ADMIN: Bagian[] = [
  { judul: "Persiapan pertama (sekali saja)", langkah: [
    <>Buka <Link className="font-black text-primary underline" href="/admin/pengaturan">Pengaturan</Link>: pasang QRIS, isi WhatsApp admin, ganti PIN cadangan.</>,
    <>Buka <Link className="font-black text-primary underline" href="/admin/akun">Akun & PIN</Link>: tambah akun setiap guru.</>,
    <>Buka <Link className="font-black text-primary underline" href="/admin/kelas">Kelas</Link>: buat level, isi modul tiap level, buat kelas, pilih guru, tambah jadwal.</>,
    <>Buka <Link className="font-black text-primary underline" href="/admin/murid">Murid</Link>: unduh template Excel, isi nama anak dan kelas, lalu impor. Setiap anak otomatis bisa dipakai orang tuanya untuk masuk.</>,
    <>Buka <Link className="font-black text-primary underline" href="/admin/tagihan">SPP</Link>: buat tagihan bulan ini untuk semua murid.</>,
  ]},
  { judul: "Membagikan ke orang tua", langkah: [
    "Kirim alamat aplikasi lewat grup WhatsApp kelas.",
    "Cara masuk orang tua: tab Orang tua, pilih kelas, pilih nama anak, PIN 123456.",
    "Saat pertama masuk, orang tua wajib membuat PIN sendiri.",
    "Orang tua lupa PIN: Akun & PIN, cari nama anak, ketuk Lupa PIN, lalu Reset ke 123456.",
  ]},
  { judul: "Rutin setiap bulan", langkah: [
    "Awal bulan: buat tagihan SPP di menu SPP.",
    "Setiap hari: cek Dasbor. Bukti bayar yang masuk dicocokkan dengan mutasi rekening, lalu ketuk Lunas.",
    "Pembayaran tunai: menu SPP, ketuk Lunas tunai di nama murid.",
  ]},
  { judul: "Mengecek akun orang tua atau guru", langkah: [
    "Di halaman masuk, pilih tab sesuai akun, pilih nama, lalu masukkan PIN cadangan pemilik.",
    "Anda masuk dalam mode cek: hanya melihat, tidak bisa mengubah data. Ketuk Selesai untuk keluar.",
  ]},
];

const TUTOR: Bagian[] = [
  { judul: "Setelah mengajar", langkah: [
    "Buka Kelas, pilih kelas hari ini.",
    "Absensi: semua terisi Hadir. Ubah yang izin/sakit/alfa, lalu Simpan absensi.",
    "Isi nilai tes, tandai modul yang selesai, dan tulis catatan singkat untuk orang tua.",
    "Bila murid memenuhi syarat, tombol Naikkan level akan aktif.",
  ]},
  { judul: "Izin dan pengumuman", langkah: [
    "Menu Izin: setujui atau tolak pengajuan orang tua. Yang disetujui otomatis tercatat di absensi.",
    "Menu Info: kirim pengumuman ke orang tua kelas Anda.",
  ]},
];

const ORTU: Bagian[] = [
  { judul: "Memantau anak", langkah: [
    "Beranda: level, modul, kehadiran, nilai, jadwal les berikutnya, dan catatan guru.",
    "Punya lebih dari satu anak? Ketuk nama anak untuk berpindah.",
  ]},
  { judul: "Izin, SPP, dan chat", langkah: [
    "Izin / Sakit: isi tanggal dan alasan, guru akan menyetujui.",
    "Bayar SPP: scan QRIS, bayar, lalu unggah foto bukti. Status berubah Lunas setelah dicek admin.",
    "Chat Tutor: membuka WhatsApp guru kelas anak.",
  ]},
];

export default async function Panduan() {
  const u = await requireUser();
  const isi = u.role === "admin" ? ADMIN : u.role === "tutor" ? TUTOR : ORTU;
  return (
    <>
      <Title back="/profil" ikon="buku">Panduan</Title>
      {isi.map((b) => (
        <section key={b.judul} className="card p-5">
          <h2 className="mb-3 text-lg font-black">{b.judul}</h2>
          <ol className="space-y-3">
            {b.langkah.map((l, i) => (
              <li key={i} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sun text-sm font-black">{i + 1}</span>
                <span className="pt-0.5 font-semibold">{l}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}
