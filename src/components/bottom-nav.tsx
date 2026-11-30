"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon, type NamaIkon } from "./icons";

export type NavItem = { href: string; label: string; icon: NamaIkon };

export function BottomNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_rgb(30_42_74/0.06)]" aria-label="Menu utama">
      <ul className="mx-auto flex max-w-xl">
        {items.map((i) => {
          const on = path === i.href || path.startsWith(i.href + "/");
          return (
            <li key={i.href} className="flex-1">
              <Link href={i.href} aria-current={on ? "page" : undefined}
                className={`flex min-h-[4.25rem] flex-col items-center justify-center gap-1 text-xs font-extrabold ${on ? "text-primary" : "text-muted"}`}>
                <span className={`grid h-8 w-14 place-items-center rounded-full ${on ? "bg-primary-soft" : ""}`}><Ikon n={i.icon} /></span>
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
