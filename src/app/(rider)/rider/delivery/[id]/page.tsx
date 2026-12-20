import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Navigation, Phone, Store } from "lucide-react";
import { getRider } from "@/features/rider/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { MiniMap } from "@/components/maps/mini-map";
import { OrderItems } from "@/components/cards/order-summary";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { RpcButton } from "@/components/common/rpc-button";
import { DeliverForm } from "@/features/rider/deliver-form";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { getMapProvider } from "@/lib/maps/provider";
import { baht, dateTime, km } from "@/lib/utils/format";
import type { Order, OrderItem } from "@/types/domain";

export default async function Delivery({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getRider();
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).eq("rider_id", ctx.userId).maybeSingle();
  if (!data) notFound();
  const o = data as Order & { order_items: OrderItem[] };
  const [{ data: parties }, { data: loc }, { data: rec }] = await Promise.all([
    supabase.rpc("order_parties", { p_order: id }),
    supabase.from("rider_locations").select("lat,lng").eq("rider_id", ctx.userId).maybeSingle(),
    supabase.from("delivery_records").select("rider_fee,wait_compensation,cancel_compensation").eq("order_id", id).maybeSingle(),
  ]);
  const p = parties as { restaurant: { name: string; phone: string; address: string }; customer: { name: string; phone: string | null } };
  const map = getMapProvider();
  const toShop = o.status === "RIDER_ASSIGNED";
  const done = ["DELIVERED", "CANCELLED"].includes(o.status);
  const target = toShop ? { lat: o.pickup_lat, lng: o.pickup_lng } : { lat: o.delivery_lat, lng: o.delivery_lng };
  return (
    <div className="space-y-3 p-4">
      <RealtimeRefresh channel={`rider-order-${id}`} subs={[{ table: "orders", filter: `id=eq.${id}` }]} />
      <PageHeader title={done ? "สรุปงาน" : toShop ? "ไปรับอาหารที่ร้าน" : "กำลังจัดส่ง"} subtitle={`#${o.order_no}`} back="/rider" action={<OrderStatusBadge status={o.status} />} />
      {!done && <MiniMap from={{ lat: o.pickup_lat, lng: o.pickup_lng }} to={{ lat: o.delivery_lat, lng: o.delivery_lng }} rider={loc} />}
      {!done && (
        <a href={map.navigationUrl(target, loc ?? undefined)} target="_blank" rel="noopener noreferrer"
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-info font-semibold text-white"><Navigation className="h-5 w-5" />เปิดแอปนำทางไป{toShop ? "ร้าน" : "ลูกค้า"}</a>
      )}
      <Card><CardBody className="space-y-3 text-sm">
        <div className="flex gap-3"><Store className="h-5 w-5 shrink-0 text-brand" /><div className="flex-1"><b>{p.restaurant.name}</b><p className="text-ink-muted">{p.restaurant.address}</p></div>
          {p.restaurant.phone && <a href={`tel:${p.restaurant.phone}`} aria-label="โทรหาร้าน" className="grid h-10 w-10 place-items-center rounded-full bg-success-light text-success"><Phone className="h-4 w-4" /></a>}</div>
        <div className="flex gap-3"><MapPin className="h-5 w-5 shrink-0 text-danger" /><div className="flex-1"><b>{p.customer?.name}</b><p className="text-ink-muted">{o.delivery_address.address_line}{o.delivery_address.details && ` · ${o.delivery_address.details}`}</p></div>
          {p.customer?.phone && <a href={`tel:${p.customer.phone}`} aria-label="โทรหาลูกค้า" className="grid h-10 w-10 place-items-center rounded-full bg-success-light text-success"><Phone className="h-4 w-4" /></a>}</div>
        {o.note && <p className="rounded-lg bg-warn-light p-2">หมายเหตุ: {o.note}</p>}
        <p className="text-ink-muted">ระยะส่ง {km(o.distance_km)} · ค่ารอบ <b className="text-brand">{baht(o.rider_fee)}</b> (เต็มจำนวน)</p>
      </CardBody></Card>
      <Card><CardBody><p className="mb-1 font-semibold">รายการที่ต้องรับ</p><OrderItems items={o.order_items} /></CardBody></Card>
      {o.status === "RIDER_ASSIGNED" && <RpcButton fn="rider_confirm_pickup" args={{ p_order: id }} size="lg" block success="ยืนยันรับอาหารแล้ว" revalidate="/rider" confirm="ตรวจสอบรายการอาหารครบแล้วใช่ไหม?">ยืนยันรับอาหารแล้ว</RpcButton>}
      {["PICKED_UP", "DELIVERING"].includes(o.status) && <DeliverForm orderId={id} userId={ctx.userId} />}
      {done && rec && <Card><CardBody className="text-sm">
        <p>ส่งสำเร็จ {dateTime(o.delivered_at)}</p><p>ค่ารอบ {baht(rec.rider_fee)}{Number(rec.wait_compensation) > 0 && ` + ค่ารอ ${baht(rec.wait_compensation)}`}{Number(rec.cancel_compensation) > 0 && ` + ค่าชดเชย ${baht(rec.cancel_compensation)}`}</p>
      </CardBody></Card>}
      {o.status === "CANCELLED" && <p className="rounded-xl bg-danger-light p-3 text-sm text-danger">งานถูกยกเลิก: {o.cancel_reason}</p>}
      <Link href={`/rider/support?order=${id}`} className="block text-center text-sm text-ink-muted">แจ้งปัญหางานนี้</Link>
    </div>
  );
}
