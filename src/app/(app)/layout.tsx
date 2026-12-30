import { Suspense } from "react";
import Image from "next/image";
import { redirect } from "next/navigation";
import type { SessionUser } from "@/lib/auth-core";
import { requireUser } from "@/lib/session";
import { BottomNav, type NavItem } from "@/components/bottom-nav";
import { SkyDecor } from "@/components/sky-decor";
import { keluarAction } from "@/app/actions";
import Link from "next/link";
import { getDb } from "@/db";
import { notifikasi } from "@/lib/data";
import { Ikon3D } from "@/components/ikon3d";

const NAV: Record<string, NavItem[]> = {
  ortu: [
    { href: "/beranda", label: "Beranda", icon: "rumah", juga: ["/anak", "/spp", "/izin", "/pesan", "/activity", "/galeri", "/biodata"] },
    { href: "/jadwal", label: "Jadwal", icon: "kalender" },
    { href: "/pengumuman", label: "Info", icon: "bel" },
    { href: "/profil", label: "Profil", icon: "orang", juga: ["/panduan", "/tentang"] },
  ],
  tutor: [
    { href: "/tutor", label: "Sesi", icon: "sekolah" },
    { href: "/rekap", label: "Rekap", icon: "grafik" },
    { href: "/persetujuan", label: "Izin", icon: "catatan" },
    { href: "/profil", label: "Lainnya", icon: "lainnya", juga: ["/panduan", "/pengumuman", "/activity", "/galeri", "/tentang"] },
  ],
  admin: [
    { href: "/admin", label: "Dasbor", icon: "grafik" },
    { href: "/admin/kelas", label: "Sesi", icon: "sekolah" },
    { href: "/admin/murid", label: "Murid", icon: "anak" },
    { href: "/admin/tagihan", label: "SPP", icon: "uang" },
    { href: "/profil", label: "Lainnya", icon: "lainnya", juga: ["/admin/pembukuan", "/admin/akun", "/admin/pengaturan", "/admin/verifikasi", "/persetujuan", "/pengumuman", "/panduan", "/rekap", "/activity", "/galeri", "/tentang"] },
  ],
};

const PERAN = { ortu: "Orang tua", tutor: "Guru", admin: "Admin" } as const;

function Lonceng({ jumlah }: { jumlah: number }) {
  return (
    <Link href="/notifikasi" aria-label={jumlah ? `Notifikasi, ${jumlah} baru` : "Notifikasi"}
      className="relative grid h-12 w-12 place-items-center rounded-2xl bg-white/20 transition-transform active:scale-90">
      <Ikon3D n="bel" size={30} />
      {jumlah > 0 && (
        <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full border-2 border-sky-2 bg-pink px-1 text-xs font-black text-white">
          {jumlah > 99 ? "99+" : jumlah}
        </span>
      )}
    </Link>
  );
}

/** Angka lonceng menyusul, supaya halaman tidak menunggu hitungannya. */
async function LoncengHidup({ u }: { u: SessionUser }) {
  return <Lonceng jumlah={(await notifikasi(getDb(), u)).filter((n) => n.baru).length} />;
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  if (u.wajibGantiPin) redirect("/ganti-pin");
  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-32">
      {u.intip && (
        <div role="status" className="sticky top-0 z-30 flex items-center gap-3 bg-ink px-4 py-2.5 text-sm font-bold text-white">
          <span className="flex-1">Mode cek: melihat akun <b>{u.nama}</b>. Data tidak bisa diubah.</span>
          <form action={keluarAction}><button className="min-h-10 rounded-xl bg-white px-3 font-black text-ink">Selesai</button></form>
        </div>
      )}
      {u.pemilik && (
        <div className="sticky top-0 z-30 flex items-center gap-3 bg-primary px-4 py-2.5 text-sm font-bold text-white">
          <span className="flex-1">Masuk sebagai pemilik web di akun <b>{u.nama}</b>. Semua data bisa diubah.</span>
          <form action={keluarAction}><button className="min-h-10 rounded-xl bg-white px-3 font-black text-primary">Selesai</button></form>
        </div>
      )}
      <header className="sky relative overflow-hidden rounded-b-[2.5rem] px-5 pb-20 pt-[max(env(safe-area-inset-top),1rem)]">
        <SkyDecor />
        <div className="relative flex items-center gap-3">
          <Image src="/brand/logo.jpg" alt="Rainbow Kids" width={52} height={52} className="rounded-2xl border-[3px] border-white" />
          <div className="flex-1 leading-tight">
            <div className="text-lg font-black">Rainbow Kids</div>
            <div className="text-sm font-bold text-white/85">{PERAN[u.role]} · {u.nama}</div>
          </div>
          <Suspense fallback={<Lonceng jumlah={0} />}><LoncengHidup u={u} /></Suspense>
        </div>
      </header>
      <main className="masuk relative -mt-14 space-y-4 px-4">{children}</main>
      <BottomNav items={NAV[u.role]} />
    </div>
  );
}
