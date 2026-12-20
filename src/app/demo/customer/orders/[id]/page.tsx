"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Bike, Check, ChevronLeft, Phone, Star } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { actions, session } from "@/demo/engine";
import { CustomerTabs } from "@/demo/ui/customer-nav";
import { DStatus, QrCard, time } from "@/demo/ui/parts";
import { STEPS, stepIndex } from "@/demo/ui/labels";
import { MiniMap } from "@/components/maps/mini-map";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/common/states";
import { baht } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function DemoTracking() {
  const { id } = useParams<{ id: string }>();
  const { s } = useDemo(); const act = useAct();
  const o = s.orders.find((x) => x.id === id);
  if (!o) return <EmptyState title="ไม่พบออเดอร์" action={<Link href="/demo/customer/orders" className="text-brand">ออเดอร์ทั้งหมด</Link>} />;
  const r = s.restaurants.find((x) => x.id === o.restaurantId)!;
  const rider = s.riders.find((x) => x.id === o.riderId);
  const food = session(s, o.foodSessionId); const del = session(s, o.deliverySessionId);
  const cur = stepIndex(o.status);
  const closed = ["CANCELLED", "REJECTED"].includes(o.status);
  const reached = (label: string) => o.history.find((h) => STEPS.find((x) => x.label === label)?.done.includes(h.status as never))?.at;
  return (
    <div className="space-y-3 pb-20">
      <div className="flex items-center gap-2"><Link href="/demo/customer/orders" aria-label="ย้อนกลับ" className="grid h-10 w-10 place-items-center rounded-full bg-white shadow-card"><ChevronLeft className="h-5 w-5" /></Link>
        <div className="flex-1"><h1 className="font-bold">#{o.no}</h1><p className="text-sm text-ink-muted">{r.name}</p></div><DStatus status={o.status} /></div>

      {o.status === "AWAITING_FOOD_PAYMENT" && !food && (
        <Card><CardBody className="space-y-2 text-sm"><p className="text-danger">ระบบชำระเงินขัดข้อง ยังสร้าง QR ไม่ได้ (ยังไม่มีการเรียกเก็บเงิน)</p>
          <Button block onClick={() => act((d) => actions.retryFoodQr(d, o.id), "สร้าง QR แล้ว")}>ลองสร้าง QR อีกครั้ง</Button></CardBody></Card>
      )}
      {food && (food.status !== "paid" || o.status === "FOOD_PAID") && o.status !== "CANCELLED" && <QrCard sess={food} title="QR ที่ 1: ค่าอาหาร (จ่ายให้ร้าน)" />}
      {del && ["AWAITING_DELIVERY_PAYMENT", "DELIVERY_PAID", "ARRIVED_AT_CUSTOMER"].includes(o.status) && <QrCard sess={del} title="QR ที่ 2: ค่าส่ง (จ่ายให้ไรเดอร์)" />}

      {rider && ["DELIVERING", "ARRIVED_AT_CUSTOMER", "AWAITING_DELIVERY_PAYMENT", "DELIVERY_PAID"].includes(o.status) && (
        <MiniMap from={{ lat: r.lat, lng: r.lng }} to={{ lat: o.addressLat, lng: o.addressLng }}
          rider={o.status === "DELIVERING" ? { lat: (r.lat + o.addressLat) / 2, lng: (r.lng + o.addressLng) / 2 } : { lat: o.addressLat, lng: o.addressLng }} />
      )}
      {rider && <Card><CardBody className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-brand-light text-brand"><Bike className="h-5 w-5" /></span>
        <div className="flex-1"><p className="font-semibold">{rider.name}</p><p className="flex items-center gap-1 text-xs text-ink-muted"><Star className="h-3 w-3 fill-warn text-warn" />4.9 · ไรเดอร์ IM · บัตร {rider.badgeNo}</p><p className="text-sm">{rider.phone}</p></div>
        <a href={`tel:${rider.phone.replace(/-/g, "")}`} aria-label={`โทรหา ${rider.name}`} className="grid h-11 w-11 place-items-center rounded-full bg-success text-white"><Phone className="h-5 w-5" /></a></CardBody></Card>}

      <Card><CardBody>
        {closed ? <div className="rounded-xl bg-danger-light p-3 text-sm"><p className="font-semibold text-danger">ออเดอร์ถูกยกเลิก</p><p>เหตุผล: {o.cancelReason}</p>
          {s.refunds.some((x) => x.orderId === o.id) && <p className="text-success">มีรายการคืนเงิน {s.refunds.filter((x) => x.orderId === o.id).map((x) => `${baht(x.amount)} (${x.status === "completed" ? "คืนแล้ว" : "กำลังคืน"})`).join(", ")}</p>}
          <p className="mt-1 text-xs text-ink-muted">หากต้องการสั่งอีกครั้ง กรุณาสร้างออเดอร์ใหม่ (ระบบจะตรวจราคาและสถานะร้านใหม่)</p></div> : (
          <ol className="space-y-2.5">{STEPS.map((st, i) => { const done = i <= cur; const now = i === cur && o.status !== "DELIVERED"; return (
            <li key={st.label} className="flex items-center gap-3 text-sm">
              <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full", done ? (now ? "bg-brand text-white ring-4 ring-brand/20" : "bg-success text-white") : "bg-line")}>{done && <Check className="h-3.5 w-3.5" />}</span>
              <span className={cn("flex-1", now ? "font-semibold text-brand" : done ? "" : "text-ink-soft")}>{st.label}</span><span className="text-xs text-ink-muted">{i === 0 ? time(o.placedAt) : time(reached(st.label))}</span>
            </li>); })}</ol>
        )}
      </CardBody></Card>

      <Card><CardBody className="space-y-1 text-sm">
        {o.lines.map((l, i) => <div key={i} className="flex justify-between"><span>{l.qty}x {l.name}{l.options.length > 0 && <span className="text-xs text-ink-muted"> ({l.options.join(", ")})</span>}</span><span>{baht(l.unit * l.qty)}</span></div>)}
        <div className="flex justify-between border-t border-line pt-1"><span className="text-ink-muted">QR ค่าอาหาร → ร้าน</span><b>{baht(o.foodAmount)}</b></div>
        {o.foodDiscount > 0 && <p className="text-xs text-success">รวมส่วนลดร้าน {baht(o.foodDiscount)}</p>}
        <div className="flex justify-between"><span className="text-ink-muted">QR ค่าส่ง → ไรเดอร์</span><b>{baht(o.deliveryAmount)}</b></div>
        <div className="flex justify-between text-xs text-ink-muted"><span>ค่าบริการแพลตฟอร์ม</span><span>฿0</span></div>
        <p className="pt-1 text-xs text-ink-muted">ส่งที่ {o.address}</p>
      </CardBody></Card>
      {["PENDING_RESTAURANT", "SEARCHING_RIDER", "AWAITING_FOOD_PAYMENT"].includes(o.status) && (
        <Button variant="outline" block onClick={() => { const reason = prompt("เหตุผลที่ยกเลิก"); if (reason) act((d) => actions.cancel(d, o.id, "customer", reason), "ยกเลิกออเดอร์แล้ว"); }}>ยกเลิกออเดอร์</Button>
      )}
      <CustomerTabs />
    </div>
  );
}
