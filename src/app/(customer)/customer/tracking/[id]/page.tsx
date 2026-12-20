import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, KeyRound, Phone, Star } from "lucide-react";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { OrderItems, OrderTotals } from "@/components/cards/order-summary";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { MiniMap } from "@/components/maps/mini-map";
import { RpcButton } from "@/components/common/rpc-button";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { ReviewForm } from "@/features/customer/review-form";
import { TestBadge } from "@/components/common/states";
import { STATUS_LABEL, TRACKING_STEPS, stepIndex } from "@/features/orders/status";
import { dateTime, timeOnly } from "@/lib/utils/format";
import type { Order, OrderItem, OrderStatus } from "@/types/domain";
import { cn } from "@/lib/utils/cn";

export default async function Tracking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("customer");
  const supabase = await createClient();
  const { data: o } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
  if (!o) notFound();
  const order = o as Order;
  const [{ data: items }, { data: history }, { data: parties }, { data: otp }, { data: loc }, { data: review }] = await Promise.all([
    supabase.from("order_items").select("*").eq("order_id", id),
    supabase.from("order_status_history").select("to_status,created_at,reason").eq("order_id", id).order("created_at"),
    supabase.rpc("order_parties", { p_order: id }),
    supabase.rpc("get_order_otp", { p_order: id }),
    order.rider_id ? supabase.from("rider_locations").select("lat,lng,updated_at").eq("rider_id", order.rider_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("reviews").select("id").eq("order_id", id).maybeSingle(),
  ]);
  const at = (s: OrderStatus) => history?.find((h) => h.to_status === s)?.created_at;
  const final = ["REJECTED", "CANCELLED", "REFUNDED", "REFUND_PENDING"].includes(order.status);
  const cur = stepIndex(order.status);
  const p = parties as { restaurant?: { name: string; phone: string }; rider?: { name: string; phone: string | null; plate: string; rating: number } } | null;
  const live = ["RIDER_ASSIGNED", "PICKED_UP", "DELIVERING"].includes(order.status);

  return (
    <div className="space-y-3 p-4">
      <RealtimeRefresh channel={`order-${id}`} subs={[{ table: "orders", filter: `id=eq.${id}` }, ...(order.rider_id ? [{ table: "rider_locations", filter: `rider_id=eq.${order.rider_id}` }] : [])]} />
      <PageHeader title="ติดตามออเดอร์" subtitle={<>#{order.order_no} · {p?.restaurant?.name} {order.is_test && <TestBadge />}</>} back="/customer/orders" />

      {(live || order.status === "SEARCHING_RIDER") && (
        <MiniMap from={{ lat: order.pickup_lat, lng: order.pickup_lng }} to={{ lat: order.delivery_lat, lng: order.delivery_lng }} rider={loc ? { lat: loc.lat, lng: loc.lng } : null} />
      )}

      {live && otp && (
        <Card className="border-brand/30 bg-brand-light"><CardBody className="flex items-center gap-3">
          <KeyRound className="h-6 w-6 text-brand" />
          <div className="flex-1"><p className="text-sm text-ink-muted">รหัสยืนยันรับอาหาร (บอกไรเดอร์เมื่อได้รับอาหาร)</p>
            <p className="text-3xl font-bold tracking-[0.3em] text-brand">{otp as string}</p></div>
        </CardBody></Card>
      )}

      <Card><CardBody>
        <div className="mb-3 flex items-center justify-between"><p className="font-semibold">สถานะ</p><OrderStatusBadge status={order.status} /></div>
        {final ? (
          <div className="rounded-xl bg-danger-light p-3 text-sm">
            <p className="font-semibold text-danger">{STATUS_LABEL[order.status]}</p>
            {order.cancel_reason && <p>เหตุผล: {order.cancel_reason}</p>}
            {order.payment_status === "refunded" && <p className="text-success">คืนเงินแล้ว {order.is_test && "(จำลอง)"}</p>}
          </div>
        ) : order.status === "CREATED" ? (
          <p className="rounded-xl bg-warn-light p-3 text-sm">รอการชำระเงิน ({order.payment_status})</p>
        ) : (
          <ol className="relative space-y-3">
            {TRACKING_STEPS.map((s, i) => {
              const done = i <= cur; const active = i === cur;
              return (
                <li key={s.key} className="flex items-center gap-3">
                  <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full", done ? (active && s.key !== "DELIVERED" ? "bg-brand text-white ring-4 ring-brand/20" : "bg-success text-white") : "bg-line text-ink-soft")}>
                    {done ? <Check className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                  </span>
                  <span className={cn("flex-1 text-sm", active ? "font-semibold text-brand" : done ? "text-ink" : "text-ink-soft")}>{s.label}
                    {active && s.key === "PREPARING" && order.prep_minutes && <span className="block text-xs text-ink-muted">ประมาณ {order.prep_minutes} นาที</span>}</span>
                  <span className="text-xs text-ink-muted">{timeOnly(at(s.key))}</span>
                </li>
              );
            })}
          </ol>
        )}
      </CardBody></Card>

      {p?.rider && (
        <Card><CardBody className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-light text-lg font-bold text-brand">{p.rider.name.slice(0, 1)}</div>
          <div className="flex-1"><p className="font-semibold">{p.rider.name} <span className="text-xs text-ink-muted">(ไรเดอร์ IM)</span></p>
            <p className="flex items-center gap-1 text-sm text-ink-muted"><Star className="h-4 w-4 fill-warn text-warn" />{Number(p.rider.rating).toFixed(2)} · {p.rider.plate}</p></div>
          {p.rider.phone && <a href={`tel:${p.rider.phone}`} aria-label="โทรหาไรเดอร์" className="grid h-11 w-11 place-items-center rounded-full bg-success-light text-success"><Phone className="h-5 w-5" /></a>}
        </CardBody></Card>
      )}

      <Card><CardBody>
        <p className="mb-1 font-semibold">รายการอาหาร</p>
        <OrderItems items={(items ?? []) as OrderItem[]} />
        <div className="mt-3"><OrderTotals o={order} /></div>
        <p className="mt-3 text-xs text-ink-muted">สั่งเมื่อ {dateTime(order.placed_at)} · ส่งถึง {order.delivery_address.address_line}</p>
      </CardBody></Card>

      {order.status === "DELIVERED" && !review && <ReviewForm orderId={id} hasRider={Boolean(order.rider_id)} />}

      <div className="flex gap-2">
        {["CREATED", "PENDING_RESTAURANT"].includes(order.status) && (
          <RpcButton fn="cancel_order" args={{ p_order: id, p_as: "customer" }} promptArg="p_reason" promptLabel="เหตุผลที่ยกเลิก"
            variant="outline" block success="ยกเลิกออเดอร์แล้ว" revalidate="/customer/orders">ยกเลิกออเดอร์</RpcButton>
        )}
        <Link href={`/customer/support?order=${id}`} className="flex-1"><span className="flex h-11 items-center justify-center rounded-xl border border-line bg-white text-sm">แจ้งปัญหา</span></Link>
      </div>
    </div>
  );
}
