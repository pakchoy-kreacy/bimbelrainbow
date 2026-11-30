import Image from "next/image";
import { requireUser } from "@/lib/session";
import { BottomNav, type NavItem } from "@/components/bottom-nav";

const NAV: Record<string, NavItem[]> = {
  ortu: [
    { href: "/beranda", label: "Beranda", icon: "🏠" },
    { href: "/jadwal", label: "Jadwal", icon: "📅" },
    { href: "/pengumuman", label: "Notifikasi", icon: "🔔" },
    { href: "/profil", label: "Profil", icon: "👤" },
  ],
  tutor: [
    { href: "/tutor", label: "Kelas", icon: "🏫" },
    { href: "/persetujuan", label: "Izin", icon: "📝" },
    { href: "/pengumuman", label: "Info", icon: "📣" },
    { href: "/profil", label: "Profil", icon: "👤" },
  ],
  admin: [
    { href: "/admin", label: "Dasbor", icon: "📊" },
    { href: "/admin/tagihan", label: "SPP", icon: "💳" },
    { href: "/admin/murid", label: "Murid", icon: "🧒" },
    { href: "/admin/akun", label: "Akun", icon: "🔑" },
    { href: "/profil", label: "Lainnya", icon: "⋯" },
  ],
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-24">
      <header className="flex items-center gap-3 px-4 py-3">
        <Image src="/brand/logo.jpg" alt="Rainbow Kids" width={44} height={44} className="rounded-xl" />
        <div className="leading-tight">
          <div className="font-extrabold text-primary">Rainbow Kids</div>
          <div className="text-sm text-muted">{u.nama}</div>
        </div>
      </header>
      <main className="space-y-4 px-4">{children}</main>
      <BottomNav items={NAV[u.role]} />
    </div>
  );
}
