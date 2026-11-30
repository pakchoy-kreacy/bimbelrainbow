"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon, type NamaIkon } from "./icons";

export type NavItem = { href: string; label: string; icon: NamaIkon };

/** Navigasi bawah mengambang; tab aktif jadi pil biru berisi ikon + label. */
export function BottomNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-10 mx-auto max-w-[34rem] rounded-[1.75rem] bg-white p-1.5 shadow-[0_10px_30px_-8px_rgb(27_38_71/0.35)]" aria-label="Menu utama">
      <ul className="flex">
        {items.map((i) => {
          const on = path === i.href || path.startsWith(i.href + "/");
          return (
            <li key={i.href} className="flex-1">
              <Link href={i.href} aria-current={on ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[1.35rem] text-[0.72rem] font-black transition-colors ${on ? "bg-primary text-white" : "text-muted"}`}>
                <Ikon n={i.icon} className="h-6 w-6" />
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
