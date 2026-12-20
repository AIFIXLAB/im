"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bike, FlaskConical, RotateCcw, Shield, Store, UtensilsCrossed } from "lucide-react";
import { Logo } from "@/components/common/logo";
import { useDemo } from "../store";
import { cn } from "@/lib/utils/cn";

const ROLES = [
  { href: "/demo/customer", label: "ลูกค้า", icon: UtensilsCrossed },
  { href: "/demo/merchant", label: "ร้านค้า", icon: Store },
  { href: "/demo/rider", label: "ไรเดอร์", icon: Bike },
  { href: "/demo/admin", label: "แอดมิน", icon: Shield },
];

export function DemoShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { s, reset, ready } = useDemo();
  const wide = path.startsWith("/demo/admin") || path.startsWith("/demo/merchant") || path === "/demo";
  return (
    <div className="min-h-screen bg-surface">
      <div className="bg-warn px-3 py-1 text-center text-[11px] font-semibold text-white">
        DEMO MODE · ข้อมูลจำลองเก็บในเบราว์เซอร์นี้ · ไม่มีเงินจริง · QR ไม่ใช่ PromptPay จริง
        {s.clockOffset > 0 && <span className="ml-2 rounded bg-white/25 px-1.5">เวลาจำลอง +{Math.round(s.clockOffset / 60000)} นาที</span>}
      </div>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2">
          <Link href="/demo" className="flex items-center gap-1.5"><Logo size={32} /><FlaskConical className="h-4 w-4 text-warn" /></Link>
          <nav className="no-scrollbar flex flex-1 gap-1 overflow-x-auto" aria-label="สลับบทบาท">
            {ROLES.map((r) => {
              const on = path.startsWith(r.href);
              return (
                <Link key={r.href} href={r.href} aria-current={on ? "page" : undefined}
                  className={cn("flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm", on ? "bg-brand font-semibold text-white" : "text-ink-muted hover:bg-surface")}>
                  <r.icon className="h-4 w-4" />{r.label}
                </Link>
              );
            })}
          </nav>
          <button onClick={() => confirm("รีเซ็ตข้อมูลจำลองทั้งหมดในเบราว์เซอร์นี้?") && reset()} className="flex items-center gap-1 rounded-full px-2 py-1.5 text-xs text-ink-muted hover:bg-surface" title="รีเซ็ตข้อมูล">
            <RotateCcw className="h-4 w-4" /><span className="hidden sm:inline">รีเซ็ต</span>
          </button>
        </div>
      </header>
      <main className={cn("mx-auto px-3 pb-16 pt-4", wide ? "max-w-6xl" : "max-w-md")}>{ready ? children : <p className="p-8 text-center text-ink-muted">กำลังโหลดข้อมูลจำลอง…</p>}</main>
    </div>
  );
}
