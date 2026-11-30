"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; icon: string };

export function BottomNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-black/5 bg-white/95 backdrop-blur" aria-label="Menu utama">
      <ul className="mx-auto flex max-w-xl">
        {items.map((i) => {
          const on = path === i.href || (i.href !== "/" && path.startsWith(i.href + "/"));
          return (
            <li key={i.href} className="flex-1">
              <Link href={i.href} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold ${on ? "text-primary" : "text-muted"}`}>
                <span className="text-xl" aria-hidden>{i.icon}</span>{i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
