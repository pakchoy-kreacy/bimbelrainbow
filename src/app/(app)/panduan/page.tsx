import Link from "next/link";
import { requireUser } from "@/lib/session";
import { Title } from "@/components/ui";

type Bagian = { judul: string; langkah: React.ReactNode[] };

const ADMIN: Bagian[] = [
  { judul: "Persiapan pertama (sekali saja)", langkah: [
    <>Buka <Link className="font-black text-primary underline" href="/admin/pengaturan">Pengaturan</Link>: pasang QRIS dan isi WhatsApp admin.</>,
    <>Buka <Link className="font-black text-primary underline" href="/admin/akun">Akun & PIN</Link>: tambah akun setiap guru.</>,
    <>Buka <Link className="font-black text-primary underline" href="/admin/kelas">Sesi</Link>: ketuk <b>Pasang</b> kurikulum Bimba (Baca, Tulis, Hitung), lalu buat sesi, pilih guru, tambah jadwal.</>,
    <>Buka <Link className="font-black text-primary underline" href="/admin/murid">Murid</Link>: unduh template Excel, isi nama anak, sesi, dan level Baca/Tulis/Hitung, lalu impor. Setiap anak otomatis bisa dipakai orang tuanya untuk masuk.</>,
    <>Buka <Link className="font-black text-primary underline" href="/admin/tagihan">SPP</Link>: buat tagihan bulan ini untuk semua murid.</>,
  ]},
  { judul: "Membagikan ke orang tua", langkah: [
    "Kirim alamat aplikasi lewat grup WhatsApp kelas.",
    "Cara masuk orang tua: tab Orang tua, pilih nama anak, lalu Masuk. Tidak perlu PIN.",
    "Biodata cukup diisi sekali oleh orang tua. Perubahan setelah itu lewat admin di menu Murid.",
    "Guru lupa PIN: Akun & PIN, ketuk pensil di nama guru, lalu Lupa PIN: reset ke 123456.",
  ]},
  { judul: "Rutin setiap bulan", langkah: [
    "Awal bulan: buat tagihan SPP di menu SPP.",
    "Setiap hari: cek Dasbor. Bukti bayar yang masuk dicocokkan dengan mutasi rekening, lalu ketuk Lunas.",
    "Pembayaran tunai: menu SPP, ketuk Lunas tunai di nama murid.",
    "Pengeluaran: menu Lainnya, Pembukuan, Tambah catatan. SPP yang lunas terhitung sendiri, jangan dicatat lagi.",
  ]},
];

const TUTOR: Bagian[] = [
  { judul: "Setelah mengajar", langkah: [
    "Buka Sesi, pilih sesi hari ini.",
    "Absensi: semua terisi Hadir. Ubah yang izin/sakit/alfa, lalu Simpan absensi.",
    "Isi nilai tes, tandai modul yang selesai, dan tulis catatan singkat untuk orang tua.",
    "Bila murid memenuhi syarat, tombol Naikkan level akan aktif.",
  ]},
  { judul: "Izin dan pengumuman", langkah: [
    "Menu Izin: setujui atau tolak pengajuan orang tua. Yang disetujui otomatis tercatat di absensi.",
    "Lainnya → Pengumuman: kirim info ke orang tua sesi Anda. Lainnya → Galeri: unggah foto & video kegiatan.",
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
    "Chat Tutor: membuka WhatsApp guru sesi anak.",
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
