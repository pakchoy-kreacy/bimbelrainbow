"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon3D, type NamaIkon3D } from "./ikon3d";

export type NavItem = { href: string; label: string; icon: NamaIkon3D };

/** Navigasi bawah mengambang; tab aktif terangkat dengan latar biru muda, tab lain sedikit pudar. */
export function BottomNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  // Menu aktif = yang alamatnya paling panjang cocok (agar /admin/akun tidak menyalakan Dasbor /admin).
  const aktif = items.filter((i) => path === i.href || path.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav className="fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-20 mx-auto max-w-[34rem] rounded-[1.75rem] bg-white/95 p-1.5 shadow-[0_10px_30px_-8px_rgb(27_38_71/0.35)] backdrop-blur" aria-label="Menu utama">
      <ul className="flex">
        {items.map((i) => {
          const on = i.href === aktif;
          return (
            <li key={i.href} className="flex-1">
              <Link href={i.href} aria-current={on ? "page" : undefined}
                className={`group flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 rounded-[1.35rem] text-[0.72rem] font-black transition-all duration-200 active:scale-90 ${on ? "bg-primary-soft text-primary" : "text-muted"}`}>
                <Ikon3D n={i.icon} size={30} className={`transition-transform duration-200 ${on ? "-translate-y-0.5 scale-110" : "opacity-75 grayscale-[.35]"}`} />
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
