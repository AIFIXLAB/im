import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { Pagination } from "@/components/tables/pagination";
import { ReorderButton } from "@/features/customer/reorder-button";
import { ACTIVE_STATUSES } from "@/features/orders/status";
import { baht, dateTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { OrderStatus } from "@/types/domain";

export const metadata = { title: "ออเดอร์ของฉัน" };
const PAGE = 10;

export default async function Orders({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireRole("customer");
  const supabase = await createClient();
  const page = Math.max(1, Number(sp.page ?? 1));
  const active = sp.tab !== "history";
  let q = supabase.from("orders").select("id,order_no,status,total_amount,placed_at,restaurant_id,restaurants(name),order_items(menu_item_id,item_name,quantity,options,note,base_price)", { count: "exact" })
    .eq("customer_id", ctx.userId).order("placed_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  q = active ? q.in("status", ACTIVE_STATUSES) : q.not("status", "in", `(${ACTIVE_STATUSES.join(",")})`);
  const { data, count, error } = await q;
  if (error) throw error;
  return (
    <div className="p-4">
      <PageHeader title="ออเดอร์ของฉัน" />
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-white p-1 shadow-card">
        {[["active", "กำลังดำเนินการ"], ["history", "ประวัติ"]].map(([k, l]) => (
          <Link key={k} href={`/customer/orders?tab=${k}`} className={cn("rounded-lg py-2 text-center text-sm", (k === "active") === active ? "bg-brand font-semibold text-white" : "text-ink-muted")}>{l}</Link>
        ))}
      </div>
      {!data?.length ? <EmptyState icon={<ClipboardList className="h-7 w-7" />} title={active ? "ไม่มีออเดอร์ที่กำลังดำเนินการ" : "ยังไม่มีประวัติการสั่งซื้อ"} action={<Link href="/customer" className="text-brand">สั่งอาหารเลย</Link>} /> : (
        <div className="space-y-3">
          {data.map((o) => (
            <div key={o.id} className="rounded-2xl bg-white p-4 shadow-card">
              <Link href={`/customer/tracking/${o.id}`} className="block">
                <div className="flex items-center justify-between"><p className="font-semibold">{(o.restaurants as unknown as { name: string })?.name}</p><OrderStatusBadge status={o.status as OrderStatus} /></div>
                <p className="mt-1 text-sm text-ink-muted">#{o.order_no} · {dateTime(o.placed_at)}</p>
                <p className="mt-1 line-clamp-1 text-sm">{o.order_items.map((i) => `${i.quantity}x ${i.item_name}`).join(", ")}</p>
                <p className="mt-1 font-bold text-brand">{baht(o.total_amount)}</p>
              </Link>
              {!active && <ReorderButton restaurant={{ id: o.restaurant_id, name: (o.restaurants as unknown as { name: string })?.name }} items={o.order_items} />}
            </div>
          ))}
        </div>
      )}
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} href={(p) => `/customer/orders?tab=${active ? "active" : "history"}&page=${p}`} />
    </div>
  );
}
