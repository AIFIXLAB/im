import Link from "next/link";
import { ClipboardList, Phone } from "lucide-react";
import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState, TestBadge } from "@/components/common/states";
import { OrderItems } from "@/components/cards/order-summary";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { RpcButton } from "@/components/common/rpc-button";
import { Pagination } from "@/components/tables/pagination";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { baht, dateTime, timeOnly } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { Order, OrderItem, OrderStatus } from "@/types/domain";

export const metadata = { title: "ออเดอร์ร้าน" };
const TABS: Record<string, { label: string; statuses: OrderStatus[] }> = {
  new: { label: "ใหม่", statuses: ["PENDING_RESTAURANT"] },
  preparing: { label: "กำลังเตรียม", statuses: ["ACCEPTED", "PREPARING"] },
  ready: { label: "รอไรเดอร์/กำลังส่ง", statuses: ["READY_FOR_PICKUP", "SEARCHING_RIDER", "RIDER_ASSIGNED", "PICKED_UP", "DELIVERING"] },
  done: { label: "สำเร็จ", statuses: ["DELIVERED"] },
  cancelled: { label: "ยกเลิก", statuses: ["CANCELLED", "REJECTED", "REFUNDED", "REFUND_PENDING"] },
};
const PAGE = 15;

export default async function MerchantOrders({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string; id?: string }> }) {
  const sp = await searchParams;
  const { restaurant: r, perms } = await getMerchant({ need: "view_orders" });
  const tab = TABS[sp.tab ?? ""] ? sp.tab! : "new";
  const page = Math.max(1, Number(sp.page ?? 1));
  const supabase = await createClient();
  let q = supabase.from("orders").select("*, order_items(*)", { count: "exact" }).eq("restaurant_id", r.id).in("status", TABS[tab].statuses)
    .order("placed_at", { ascending: tab === "new" || tab === "preparing" }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.id) q = supabase.from("orders").select("*, order_items(*)", { count: "exact" }).eq("id", sp.id).eq("restaurant_id", r.id);
  const [{ data: orders, count, error }, ...counts] = await Promise.all([
    q, ...Object.values(TABS).slice(0, 3).map((t) => supabase.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", r.id).in("status", t.statuses)),
  ]);
  if (error) throw error;
  const canAct = perms.includes("accept_orders");
  const rv = "/merchant/orders";
  return (
    <div>
      <RealtimeRefresh channel={`m-orders-${r.id}`} subs={[{ table: "orders", filter: `restaurant_id=eq.${r.id}` }]} />
      <PageHeader title="ออเดอร์" subtitle={`${r.name} · อัปเดตอัตโนมัติ`} />
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {Object.entries(TABS).map(([k, t], i) => (
          <Link key={k} href={`/merchant/orders?tab=${k}`} className={cn("shrink-0 rounded-full border px-4 py-2 text-sm", k === tab && !sp.id ? "border-brand bg-brand text-white" : "border-line bg-white")}>
            {t.label}{i < 3 && counts[i]?.count ? <span className="ml-1 rounded-full bg-white/30 px-1.5 font-bold">{counts[i].count}</span> : null}
          </Link>
        ))}
      </div>
      {!orders?.length ? <EmptyState icon={<ClipboardList className="h-7 w-7" />} title={`ไม่มีออเดอร์${TABS[tab].label}`} description="ออเดอร์ใหม่จะแสดงที่นี่ทันที" /> : (
        <div className="grid gap-3 lg:grid-cols-2">
          {(orders as (Order & { order_items: OrderItem[] })[]).map((o) => (
            <Card key={o.id} className={cn(o.status === "PENDING_RESTAURANT" && "border-brand ring-2 ring-brand/20")}>
              <CardBody>
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-bold">#{o.order_no} {o.is_test && <TestBadge />}</p><p className="text-xs text-ink-muted">{dateTime(o.placed_at)}</p></div>
                  <OrderStatusBadge status={o.status} />
                </div>
                <OrderItems items={o.order_items} />
                {o.note && <p className="mt-1 rounded-lg bg-warn-light p-2 text-sm">หมายเหตุ: {o.note}</p>}
                <div className="mt-2 flex justify-between border-t border-line pt-2 text-sm">
                  <span className="text-ink-muted">ค่าอาหารสุทธิ (ร้านได้รับเต็ม ไม่มี GP)</span>
                  <b>{baht(Number(o.food_subtotal) - Number(o.food_discount) - (o.delivery_discount_sponsor === "merchant" ? Number(o.delivery_discount) : 0))}</b>
                </div>
                {o.delivery_discount_sponsor === "merchant" && <p className="text-xs text-ink-muted">รวมหักคูปองส่งฟรีที่ร้านสนับสนุน {baht(o.delivery_discount)}</p>}
                {o.prep_minutes && ["ACCEPTED", "PREPARING"].includes(o.status) && <p className="mt-1 text-xs text-info">รับออเดอร์ {timeOnly(o.accepted_at)} · เตรียม {o.prep_minutes} นาที</p>}
                {o.cancel_reason && <p className="mt-1 text-sm text-danger">เหตุผล: {o.cancel_reason}</p>}
                {canAct && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {o.status === "PENDING_RESTAURANT" && <>
                      <RpcButton fn="merchant_accept_order" args={{ p_order: o.id }} promptArg="p_prep_minutes" promptType="number" promptLabel="เวลาเตรียมอาหาร (นาที)"
                        promptDefault={String(r.default_prep_minutes)} className="flex-1" success="รับออเดอร์แล้ว" revalidate={rv}>รับออเดอร์</RpcButton>
                      <RpcButton fn="merchant_reject_order" args={{ p_order: o.id }} promptArg="p_reason" promptLabel="เหตุผลที่ปฏิเสธ" variant="outline" success="ปฏิเสธออเดอร์แล้ว" revalidate={rv}>ปฏิเสธ</RpcButton>
                    </>}
                    {o.status === "ACCEPTED" && <RpcButton fn="merchant_start_preparing" args={{ p_order: o.id }} className="flex-1" revalidate={rv}>เริ่มเตรียมอาหาร</RpcButton>}
                    {["ACCEPTED", "PREPARING"].includes(o.status) && <RpcButton fn="merchant_mark_ready" args={{ p_order: o.id }} variant="success" className="flex-1" success="แจ้งไรเดอร์แล้ว" revalidate={rv}>อาหารพร้อมรับ</RpcButton>}
                    {["ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "SEARCHING_RIDER", "RIDER_ASSIGNED"].includes(o.status) &&
                      <RpcButton fn="cancel_order" args={{ p_order: o.id, p_as: "merchant" }} promptArg="p_reason" promptLabel="เหตุผลที่ยกเลิก" confirm="ลูกค้าจะได้รับเงินคืน และหากมีไรเดอร์รับงานแล้ว ไรเดอร์จะได้รับค่าชดเชยตามนโยบาย" variant="ghost" revalidate={rv}>ยกเลิก</RpcButton>}
                    <Link href={`/merchant/support?order=${o.id}`} className="ml-auto self-center text-xs text-ink-muted"><Phone className="inline h-3 w-3" /> แจ้งปัญหา</Link>
                  </div>
                )}
              </CardBody>
            </Card>
          ))}
        </div>
      )}
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} href={(p) => `/merchant/orders?tab=${tab}&page=${p}`} />
    </div>
  );
}
