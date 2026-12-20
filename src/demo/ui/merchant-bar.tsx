"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAct, useDemo } from "../store";
import { cn } from "@/lib/utils/cn";
export function MerchantBar() {
  const { s } = useDemo(); const act = useAct(); const p = usePathname();
  const tabs = [["/demo/merchant", "ออเดอร์"], ["/demo/merchant/menu", "เมนู"], ["/demo/merchant/finance", "การเงิน/สมาชิก"]];
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <select aria-label="เลือกร้าน" value={s.actingRestaurantId} onChange={(e) => act((d) => { d.actingRestaurantId = e.target.value; })} className="h-10 rounded-xl border border-line bg-white px-3 font-semibold">
        {s.restaurants.filter((r) => r.verification === "approved").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <div className="flex gap-1 rounded-xl bg-white p-1 shadow-card">{tabs.map(([h, l]) => <Link key={h} href={h} className={cn("rounded-lg px-3 py-1.5 text-sm", p === h ? "bg-brand text-white" : "text-ink-muted")}>{l}</Link>)}</div>
    </div>
  );
}
