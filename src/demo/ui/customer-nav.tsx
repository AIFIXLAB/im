"use client";
import Link from "next/link";
import { ClipboardList, Home, ShoppingCart, UserRound } from "lucide-react";
import { useDemo } from "../store";
import { ACTIVE } from "../engine";
export function CustomerTabs() {
  const { s } = useDemo();
  const n = s.cart.lines.reduce((t, l) => t + l.qty, 0);
  const active = s.orders.filter((o) => o.customerId === s.actingCustomerId && ACTIVE.includes(o.status)).length;
  const cls = "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-ink-muted";
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white">
      <div className="mx-auto flex max-w-md">
        <Link href="/demo/customer" className={cls}><Home className="h-5 w-5" />หน้าแรก</Link>
        <Link href="/demo/customer/cart" className={`${cls} relative`}><ShoppingCart className="h-5 w-5" />ตะกร้า{n > 0 && <span className="absolute right-[30%] top-1 rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">{n}</span>}</Link>
        <Link href="/demo/customer/orders" className={`${cls} relative`}><ClipboardList className="h-5 w-5" />ออเดอร์{active > 0 && <span className="absolute right-[30%] top-1 rounded-full bg-danger px-1.5 text-[10px] font-bold text-white">{active}</span>}</Link>
        <Link href="/demo/customer/profile" className={cls}><UserRound className="h-5 w-5" />ฉัน</Link>
      </div>
    </nav>
  );
}
