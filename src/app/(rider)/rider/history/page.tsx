import Link from "next/link";
import { getRider } from "@/features/rider/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { Pagination } from "@/components/tables/pagination";
import { baht, dateTime, km } from "@/lib/utils/format";
import type { OrderStatus } from "@/types/domain";
export const metadata = { title: "ประวัติงาน" };
export default async function History({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: pg } = await searchParams; const page = Math.max(1, Number(pg ?? 1));
  const { ctx } = await getRider();
  const supabase = await createClient();
  const { data, count } = await supabase.from("orders").select("id,order_no,status,rider_fee,distance_km,assigned_at,restaurants(name)", { count: "exact" })
    .eq("rider_id", ctx.userId).order("assigned_at", { ascending: false }).range((page - 1) * 20, page * 20 - 1);
  return (
    <div className="p-4"><PageHeader title="ประวัติรับงาน" />
      {!data?.length ? <EmptyState title="ยังไม่มีประวัติงาน" /> : <div className="space-y-2">{data.map((o) => (
        <Link key={o.id} href={`/rider/delivery/${o.id}`} className="flex items-center gap-2 rounded-2xl bg-white p-3 text-sm shadow-card">
          <span className="flex-1"><b>{(o.restaurants as unknown as { name: string })?.name}</b><span className="block text-xs text-ink-muted">#{o.order_no} · {dateTime(o.assigned_at)} · {km(o.distance_km)}</span></span>
          <OrderStatusBadge status={o.status as OrderStatus} /><b>{baht(o.rider_fee)}</b></Link>))}</div>}
      <Pagination page={page} total={count ?? 0} pageSize={20} href={(p) => `/rider/history?page=${p}`} />
    </div>
  );
}
