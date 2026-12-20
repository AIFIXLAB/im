"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface NavItem { href: string; label: string; icon: LucideIcon; exact?: boolean; badge?: number }

export function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="เมนูหลัก" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
      <ul className="mx-auto flex max-w-md">
        {items.map((it) => {
          const active = isActive(pathname, it);
          return (
            <li key={it.href} className="flex-1">
              <Link href={it.href} aria-current={active ? "page" : undefined}
                className={cn("relative flex flex-col items-center gap-0.5 pb-1 pt-2 text-[11px]", active ? "font-semibold text-brand" : "text-ink-muted")}>
                <it.icon className="h-[22px] w-[22px]" />{it.label}
                {!!it.badge && <span className="absolute right-[22%] top-1 h-2 w-2 rounded-full bg-danger" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SideNav({ items, dark }: { items: NavItem[]; dark?: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="เมนู" className="space-y-0.5">
      {items.map((it) => {
        const active = isActive(pathname, it);
        return (
          <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
            className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
              dark ? (active ? "bg-brand text-white" : "text-white/75 hover:bg-white/10 hover:text-white")
                   : (active ? "bg-brand-light font-semibold text-brand" : "text-ink-muted hover:bg-surface hover:text-ink"))}>
            <it.icon className="h-[18px] w-[18px]" /><span className="flex-1">{it.label}</span>
            {!!it.badge && <span className="rounded-full bg-danger px-1.5 text-[11px] font-bold text-white">{it.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
