import Link from "next/link";
import { AktifkanNotif } from "@/components/aktifkan-notif";
import { vapidPublik } from "@/lib/push";
import { Kirim } from "@/components/kirim";
import { keluarAction } from "@/app/actions";
import { getDb } from "@/db";
import { infoCabang, listMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Title } from "@/components/ui";
import { InstallButton } from "@/components/install-button";
import { Ikon3D, type NamaIkon3D } from "@/components/ikon3d";

const ROLE = { ortu: "Orang tua", tutor: "Guru", admin: "Admin" } as const;
const TUGAS = {
  ortu: "Memantau perkembangan anak, izin, dan SPP.",
  tutor: "Mengajar, lalu merekap perkembangan belajar dan kehadiran murid.",
  admin: "Merekap administrasi (murid, SPP, akun) dan bisa mengakses semua menu.",
} as const;
type Menu = { href: string; t: string; d: string; i: NamaIkon3D };

const MENU_ADMIN: Menu[] = [
  { href: "/rekap", t: "Rekap bulanan", d: "Kehadiran, perkembangan, SPP; unduh Excel", i: "grafik" },
  { href: "/admin/pembukuan", t: "Pembukuan", d: "Uang masuk, pengeluaran, dan sisa tiap bulan", i: "kartu" },
  { href: "/admin/pengaturan", t: "Pengaturan", d: "QRIS dan profil bimbel", i: "sekolah" },
  { href: "/admin/akun", t: "Akun & PIN", d: "Tambah guru/admin, reset PIN lupa", i: "kunci" },
  { href: "/admin/verifikasi", t: "Verifikasi bayar", d: "Cek bukti transfer orang tua", i: "centang" },
  { href: "/persetujuan", t: "Izin / sakit", d: "Pengajuan yang menunggu", i: "sakit" },
  { href: "/pengumuman", t: "Pengumuman", d: "Kirim info ke orang tua", i: "toa" },
  { href: "/activity", t: "Activity Time", d: "Kegiatan harian dan acara", i: "palet" },
  { href: "/galeri", t: "Galeri", d: "Foto & video untuk orang tua", i: "kamera" },
  { href: "/panduan", t: "Panduan", d: "Cara pakai aplikasi", i: "buku" },
  { href: "/tentang", t: "Tentang kami", d: "Visi & misi bimbel", i: "matahari" },
];
const MENU_TUTOR: Menu[] = [
  { href: "/tutor", t: "Sesi saya", d: "Isi absen, nilai, modul, catatan", i: "sekolah" },
  { href: "/rekap", t: "Rekap bulanan", d: "Perkembangan & kehadiran; unduh Excel", i: "grafik" },
  { href: "/persetujuan", t: "Izin / sakit", d: "Setujui pengajuan orang tua", i: "sakit" },
  { href: "/pengumuman", t: "Pengumuman", d: "Kirim info ke sesi", i: "toa" },
  { href: "/activity", t: "Activity Time", d: "Kegiatan sesi", i: "palet" },
  { href: "/galeri", t: "Galeri", d: "Unggah foto & video kegiatan", i: "kamera" },
  { href: "/tentang", t: "Tentang kami", d: "Visi & misi bimbel", i: "matahari" },
  { href: "/panduan", t: "Panduan", d: "Cara pakai aplikasi", i: "buku" },
];

export default async function Profil() {
  const u = await requireUser();
  const db = getDb();
  const [anak, cab] = await Promise.all([u.role === "ortu" ? listMurid(db, u) : [], infoCabang(db, u)]);
  const menu = u.role === "admin" ? MENU_ADMIN : u.role === "tutor" ? MENU_TUTOR : [
    { href: "/panduan", t: "Panduan", d: "Cara pakai aplikasi", i: "buku" as const },
    { href: "/tentang", t: "Tentang kami", d: "Visi & misi bimbel", i: "matahari" as const },
  ];
  const waAdmin = cab?.whatsapp ? `https://wa.me/${cab.whatsapp.replace(/^0/, "62")}` : null;
  return (
    <>
      <Title ikon={u.role === "admin" ? "lainnya" : "orang"}>{u.role === "admin" ? "Menu lainnya" : "Profil"}</Title>
      <div className="card flex items-center gap-4 p-5">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-2xl font-black text-white">{u.nama.charAt(0).toUpperCase()}</span>
        <div><div className="text-xl font-black">{u.nama}</div><div className="font-bold text-muted">{ROLE[u.role]} · {cab?.nama}</div><div className="text-sm font-semibold text-muted">{TUGAS[u.role]}</div></div>
      </div>

      {menu.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {menu.map((m) => (
            <Link key={m.href} href={m.href} className="card flex flex-col gap-2 p-4 active:scale-[.97]">
              <Ikon3D n={m.i} size={40} />
              <span className="font-black leading-tight">{m.t}</span>
              <span className="text-xs font-semibold text-muted">{m.d}</span>
            </Link>
          ))}
        </div>
      )}

      {anak.length > 0 && (
        <div className="card p-5">
          <h2 className="mb-3 font-black">Anak saya</h2>
          <ul className="space-y-2">
            {anak.map((a) => (
              <li key={a.id}><Link href={`/anak/${a.id}`} className="flex items-center justify-between rounded-2xl bg-bg px-4 py-3 font-black">{a.nama}<span className="text-sm text-primary">Lihat perkembangan</span></Link>
                <Link href={`/biodata?anak=${a.id}`} className="mt-1 block px-4 text-sm font-black text-primary underline">Biodata {a.nama}</Link></li>
            ))}
          </ul>
        </div>
      )}

      {u.role !== "admin" && waAdmin && (
        <a href={waAdmin} target="_blank" rel="noopener noreferrer" className="btn btn-soft w-full">Hubungi admin bimbel (WhatsApp)</a>
      )}
      <InstallButton />
      {!u.intip && <AktifkanNotif kunciPublik={vapidPublik()} />}
      {!u.intip && u.role !== "ortu" && <Link href="/ganti-pin" className="btn btn-soft w-full">Ganti PIN saya</Link>}
      <form action={keluarAction}><Kirim className="btn btn-warn w-full">Keluar</Kirim></form>
    </>
  );
}
