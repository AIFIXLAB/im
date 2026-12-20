"use client";
import Link from "next/link";
import { useDemo } from "@/demo/store";
import { CustomerTabs } from "@/demo/ui/customer-nav";
import { DStatus, time } from "@/demo/ui/parts";
import { EmptyState } from "@/components/common/states";
import { baht } from "@/lib/utils/format";
export default function DemoOrders() {
  const { s } = useDemo();
  return (
    <div className="pb-20">
      <h1 className="mb-3 text-xl font-bold">ออเดอร์ของฉัน</h1>
      {!s.orders.length ? <EmptyState title="ยังไม่มีออเดอร์" action={<Link href="/demo/customer" className="text-brand">สั่งอาหาร</Link>} /> : (
        <div className="space-y-2">{s.orders.map((o) => (
          <Link key={o.id} href={`/demo/customer/orders/${o.id}`} className="block rounded-2xl bg-white p-3 shadow-card">
            <div className="flex items-center justify-between"><b>{s.restaurants.find((r) => r.id === o.restaurantId)?.name}</b><DStatus status={o.status} /></div>
            <p className="text-sm text-ink-muted">#{o.no} · {time(o.placedAt)} · {o.lines.map((l) => `${l.qty}x ${l.name}`).join(", ")}</p>
            <p className="text-sm font-bold text-brand">{baht(o.foodAmount + o.deliveryAmount)}</p>
          </Link>))}</div>
      )}
      <CustomerTabs />
    </div>
  );
}
