import Image from "next/image";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { BottomNav, type NavItem } from "@/components/bottom-nav";

const NAV: Record<string, NavItem[]> = {
  ortu: [
    { href: "/beranda", label: "Beranda", icon: "rumah" },
    { href: "/jadwal", label: "Jadwal", icon: "kalender" },
    { href: "/pengumuman", label: "Info", icon: "bel" },
    { href: "/profil", label: "Profil", icon: "orang" },
  ],
  tutor: [
    { href: "/tutor", label: "Kelas", icon: "kelas" },
    { href: "/persetujuan", label: "Izin", icon: "catatan" },
    { href: "/pengumuman", label: "Info", icon: "toa" },
    { href: "/profil", label: "Profil", icon: "orang" },
  ],
  admin: [
    { href: "/admin", label: "Dasbor", icon: "grafik" },
    { href: "/admin/kelas", label: "Kelas", icon: "kelas" },
    { href: "/admin/murid", label: "Murid", icon: "anak" },
    { href: "/admin/tagihan", label: "SPP", icon: "kartu" },
    { href: "/profil", label: "Lainnya", icon: "lainnya" },
  ],
};

const PERAN = { ortu: "Orang tua", tutor: "Guru", admin: "Admin" } as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  if (u.wajibGantiPin) redirect("/ganti-pin");
  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-28">
      <header className="flex items-center gap-3 px-4 pb-2 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <Image src="/brand/logo.jpg" alt="Rainbow Kids" width={44} height={44} className="rounded-2xl" />
        <div className="leading-tight">
          <div className="font-black text-primary">Rainbow Kids</div>
          <div className="text-sm font-semibold text-muted">{PERAN[u.role]} · {u.nama}</div>
        </div>
      </header>
      <main className="space-y-4 px-4">{children}</main>
      <BottomNav items={NAV[u.role]} />
    </div>
  );
}
