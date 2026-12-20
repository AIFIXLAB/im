import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { OrderItems, OrderTotals } from "@/components/cards/order-summary";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { RpcButton } from "@/components/common/rpc-button";
import { MiniMap } from "@/components/maps/mini-map";
import { TestBadge } from "@/components/common/states";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { STATUS_LABEL } from "@/features/orders/status";
import { baht, dateTime } from "@/lib/utils/format";
import type { Order, OrderItem, OrderStatus } from "@/types/domain";

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as Order & { order_items: OrderItem[] };
  const [{ data: hist }, { data: parties }, { data: ledger }, { data: pays }, { data: loc }, { data: events }] = await Promise.all([
    supabase.from("order_status_history").select("*").eq("order_id", id).order("created_at"),
    supabase.rpc("order_parties", { p_order: id }),
    supabase.from("payment_transactions").select("*").eq("order_id", id).order("created_at"),
    supabase.from("payments").select("*").eq("order_id", id),
    o.rider_id ? supabase.from("rider_locations").select("lat,lng").eq("rider_id", o.rider_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("event_logs").select("*").eq("order_id", id).order("created_at"),
  ]);
  const p = parties as { restaurant: { name: string; phone: string }; rider: { name: string; phone: string } | null; customer: { name: string; phone: string } };
  const final = ["DELIVERED", "CANCELLED", "REJECTED", "REFUNDED"].includes(o.status);
  return (
    <div className="space-y-4">
      <RealtimeRefresh channel={`admin-order-${id}`} subs={[{ table: "orders", filter: `id=eq.${id}` }]} />
      <PageHeader title={<>#{o.order_no} {o.is_test && <TestBadge />}</>} subtitle={dateTime(o.placed_at)} back="/admin/live-orders" action={<OrderStatusBadge status={o.status} />} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card><CardHeader title="ผู้เกี่ยวข้อง" /><CardBody className="space-y-2 text-sm">
          <p><span className="text-ink-muted">ลูกค้า:</span> {p.customer?.name} {p.customer?.phone}</p>
          <p><span className="text-ink-muted">ส่งที่:</span> {o.delivery_address.address_line}</p>
          <p><span className="text-ink-muted">ร้าน:</span> {p.restaurant.name} {p.restaurant.phone}</p>
          <p><span className="text-ink-muted">ไรเดอร์:</span> {p.rider ? `${p.rider.name} ${p.rider.phone ?? ""}` : "-"}</p>
          <p><span className="text-ink-muted">ระยะ:</span> {o.distance_km} กม. (เส้นตรงโดยประมาณ)</p>
        </CardBody></Card>
        <Card><CardHeader title="ยอดเงิน" /><CardBody><OrderTotals o={o} showRider /><p className="mt-2 text-xs text-ink-muted">ชำระ: {o.payment_method} / {o.payment_status}</p></CardBody></Card>
        <Card><CardHeader title="จัดการ" /><CardBody className="space-y-2">
          {!final && <RpcButton fn="cancel_order" args={{ p_order: id, p_as: "admin" }} promptArg="p_reason" promptLabel="เหตุผลการยกเลิก (บันทึก Audit Log)" variant="danger" block
            confirm="ระบบจะคืนเงินลูกค้า และจ่ายค่าชดเชยไรเดอร์ตามนโยบายหากรับงานแล้ว" revalidate={`/admin/orders/${id}`}>ยกเลิกออเดอร์</RpcButton>}
          {o.cancel_reason && <p className="text-sm text-danger">เหตุผลยกเลิก: {o.cancel_reason} ({o.cancelled_by})</p>}
        </CardBody></Card>
      </div>
      {o.rider_id && !final && <MiniMap from={{ lat: o.pickup_lat, lng: o.pickup_lng }} to={{ lat: o.delivery_lat, lng: o.delivery_lng }} rider={loc} />}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="รายการอาหาร (Snapshot)" /><CardBody><OrderItems items={o.order_items} /></CardBody></Card>
        <Card><CardHeader title="ประวัติสถานะ" /><CardBody><ol className="space-y-1.5 text-sm">{(hist ?? []).map((h) => (
          <li key={h.id} className="flex gap-2"><span className="w-32 text-ink-muted">{dateTime(h.created_at)}</span><OrderStatusBadge status={h.to_status as OrderStatus} /><span className="text-xs text-ink-muted">{h.actor_role}{h.reason && ` · ${h.reason}`}</span></li>))}</ol></CardBody></Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="ธุรกรรม / บัญชีแยกประเภท" subtitle="เงินที่ต้องจ่ายร้านและไรเดอร์ ไม่ใช่รายได้บริษัท" /><CardBody>
          <ul className="text-sm">{(pays ?? []).map((x) => <li key={x.id} className="flex justify-between border-t border-line py-1.5"><span>Payment {x.provider} {x.is_test && "(TEST)"}</span><span>{x.status} · {baht(x.amount)}</span></li>)}
            {(ledger ?? []).map((x) => <li key={x.id} className="flex justify-between border-t border-line py-1.5"><span>{x.account}<span className="block text-xs text-ink-muted">{x.description}</span></span><span>{baht(x.amount)}</span></li>)}</ul>
        </CardBody></Card>
        <Card><CardHeader title="Event Log" /><CardBody><ul className="text-xs">{(events ?? []).map((e) => <li key={e.id} className="border-t border-line py-1"><b>{e.event}</b> · {dateTime(e.created_at)}</li>)}</ul>
          <p className="mt-2 text-xs text-ink-muted">สถานะปัจจุบัน: {STATUS_LABEL[o.status]}</p></CardBody></Card>
      </div>
    </div>
  );
}
