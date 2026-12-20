"use client";
import { useState } from "react";
import { AlertTriangle, ClipboardCheck } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { actions, canOrder, overdueBills, session, subValid, type Order } from "@/demo/engine";
import { MerchantBar } from "@/demo/ui/merchant-bar";
import { DStatus, NoticeList, time } from "@/demo/ui/parts";
import { StatCard } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { baht } from "@/lib/utils/format";

const COLS: { title: string; st: Order["status"][] }[] = [
  { title: "ออเดอร์ใหม่", st: ["PENDING_RESTAURANT"] },
  { title: "รอไรเดอร์ / รอลูกค้าชำระ", st: ["SEARCHING_RIDER", "AWAITING_FOOD_PAYMENT"] },
  { title: "ชำระแล้ว · ทำอาหาร", st: ["FOOD_PAID", "PREPARING"] },
  { title: "พร้อมส่งมอบ", st: ["READY_FOR_PICKUP"] },
];

export default function DemoMerchant() {
  const { s } = useDemo(); const act = useAct();
  const r = s.restaurants.find((x) => x.id === s.actingRestaurantId)!;
  const mine = s.orders.filter((o) => o.restaurantId === r.id);
  const done = mine.filter((o) => o.status === "DELIVERED");
  return (
    <div>
      <MerchantBar />
      {!subValid(s, r) && <div className="mb-3 flex items-center gap-2 rounded-2xl bg-danger-light p-3 text-sm text-danger"><AlertTriangle className="h-5 w-5" />{r.sub.status === "unpaid" ? "ร้านยังไม่เปิดใช้งาน — ชำระค่าสมาชิกเดือนแรก" : "สมาชิกหมดอายุ ร้านปิดชั่วคราว ข้อมูลยังอยู่ครบ — ชำระค่าสมาชิก"}ที่แท็บ “การเงิน/สมาชิก”</div>}
      {overdueBills(s, r.id).length > 0 && <div className="mb-3 flex items-center gap-2 rounded-2xl bg-danger-light p-3 text-sm text-danger"><AlertTriangle className="h-5 w-5" />มีบิลค่าบริการเลยกำหนด ร้านหยุดรับออเดอร์ใหม่ชั่วคราว — ชำระที่แท็บ “การเงิน/สมาชิก” แล้วเปิดได้ทันที</div>}
      <div className="grid gap-3 md:grid-cols-4">
        <Card className="md:col-span-1"><CardBody>
          <p className="font-bold">{r.name}</p>
          <div className="mt-1 flex flex-wrap gap-1"><Badge tone={canOrder(s, r) ? "green" : "gray"}>{canOrder(s, r) ? "เปิดรับออเดอร์" : "ปิด"}</Badge><Badge tone={r.sub.status === "active" ? "blue" : "red"}>{r.sub.status === "unpaid" ? "ยังไม่ชำระ" : r.sub.status === "active" ? "สมาชิก" : "หมดอายุ"}</Badge></div>
          <Button className="mt-3" block variant={r.open ? "outline" : "success"} onClick={() => act((d) => actions.setOpen(d, r.id, !r.open), r.open ? "ปิดร้านแล้ว" : "เปิดร้านแล้ว")}>{r.open ? "ปิดร้าน" : "เปิดร้าน"}</Button>
        </CardBody></Card>
        <StatCard label="ยอดขายสำเร็จ" value={baht(done.reduce((t, o) => t + o.foodAmount, 0))} hint={`ค่าบริการ ${s.settings.commissionPercent ?? 0}% · เงินเข้าบัญชีร้านโดยตรง`} />
        <StatCard label="ออเดอร์ทั้งหมด" value={mine.length} tone="blue" />
        <StatCard label="ยกเลิก/ปฏิเสธ" value={mine.filter((o) => ["CANCELLED", "REJECTED"].includes(o.status)).length} tone="red" />
      </div>
      <div className="mt-3"><NoticeList role="merchant" targetId={r.id} /></div>
      <div className="mt-4 grid gap-3 lg:grid-cols-4">
        {COLS.map((c) => { const list = mine.filter((o) => c.st.includes(o.status)); return (
          <section key={c.title} className="rounded-2xl bg-white/60 p-2">
            <h2 className="mb-2 px-1 text-sm font-bold">{c.title} <span className="text-ink-muted">({list.length})</span></h2>
            <div className="space-y-2">{list.length ? list.map((o) => <OrderCard key={o.id} o={o} />) : <p className="px-1 text-xs text-ink-soft">ว่าง</p>}</div>
          </section>); })}
      </div>
      <h2 className="mb-2 mt-6 font-bold">ประวัติ</h2>
      {mine.filter((o) => ["DELIVERED", "CANCELLED", "REJECTED", "DELIVERING", "ARRIVED_AT_CUSTOMER", "AWAITING_DELIVERY_PAYMENT", "DELIVERY_PAID"].includes(o.status)).length === 0
        ? <EmptyState title="ยังไม่มีประวัติ" />
        : <div className="grid gap-2 md:grid-cols-2">{mine.filter((o) => ["DELIVERED", "CANCELLED", "REJECTED", "DELIVERING", "ARRIVED_AT_CUSTOMER", "AWAITING_DELIVERY_PAYMENT", "DELIVERY_PAID"].includes(o.status)).map((o) => (
          <div key={o.id} className="flex items-center gap-2 rounded-xl bg-white p-3 text-sm shadow-card"><b>#{o.no}</b><span className="flex-1 text-ink-muted">{time(o.placedAt)}</span><DStatus status={o.status} /><span>{baht(o.foodAmount)}</span></div>))}</div>}
    </div>
  );
}

function OrderCard({ o }: { o: Order }) {
  const { s } = useDemo(); const act = useAct();
  const [prep, setPrep] = useState("15"); const [no, setNo] = useState(""); const [badge, setBadge] = useState(false);
  const food = session(s, o.foodSessionId);
  const rider = s.riders.find((x) => x.id === o.riderId);
  return (
    <Card className={o.status === "PENDING_RESTAURANT" ? "border-brand ring-2 ring-brand/20" : ""}><CardBody className="space-y-2 p-3 text-sm">
      <div className="flex items-center justify-between"><b>#{o.no}</b><DStatus status={o.status} /></div>
      {o.lines.map((l, i) => <p key={i}>{l.qty}x {l.name}{l.options.length > 0 && <span className="text-xs text-ink-muted"> ({l.options.join(", ")})</span>}{l.note && <span className="block text-xs text-warn">“{l.note}”</span>}</p>)}
      <p className="border-t border-line pt-1">ค่าอาหาร (ร้านได้รับเต็ม): <b>{baht(o.foodAmount)}</b></p>
      {rider && <p className="text-xs text-ink-muted">ไรเดอร์: {rider.name} · บัตร {rider.badgeNo}</p>}
      {o.needsRider && <Badge tone="orange">ไรเดอร์ยกเลิก · กำลังหาคนใหม่</Badge>}
      {o.status === "PENDING_RESTAURANT" && <>
        <div className="flex items-center gap-2"><span className="text-xs">เวลาเตรียม</span><Input className="h-9 w-20" type="number" value={prep} onChange={(e) => setPrep(e.target.value)} />นาที</div>
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" onClick={() => act((d) => actions.merchantAccept(d, o.id, Number(prep) || 15), "รับออเดอร์แล้ว · กำลังหาไรเดอร์")}>รับออเดอร์</Button>
          <Button size="sm" variant="outline" onClick={() => { const r = prompt("เหตุผลที่ปฏิเสธ"); if (r) act((d) => actions.merchantReject(d, o.id, r), "ปฏิเสธออเดอร์แล้ว"); }}>ปฏิเสธ</Button>
        </div></>}
      {o.status === "SEARCHING_RIDER" && <p className="rounded-lg bg-warn-light p-2 text-xs">รอไรเดอร์รับงาน — ยังไม่สร้าง QR ค่าอาหาร · <b>ยังไม่ต้องทำอาหาร</b></p>}
      {o.status === "AWAITING_FOOD_PAYMENT" && <p className="rounded-lg bg-danger-light p-2 text-xs text-danger">รอลูกค้าชำระ QR ค่าอาหาร {food && `(Tx ${food.txId})`} — <b>ห้ามเริ่มทำอาหาร</b></p>}
      {o.status === "FOOD_PAID" && <Button size="sm" block onClick={() => act((d) => actions.merchantPrepare(d, o.id), "เริ่มเตรียมอาหาร")}><ClipboardCheck className="h-4 w-4" />ยืนยันชำระแล้ว · เริ่มทำอาหาร</Button>}
      {o.status === "PREPARING" && <Button size="sm" variant="success" block onClick={() => act((d) => actions.merchantReady(d, o.id), "แจ้งไรเดอร์แล้ว")}>อาหารพร้อมรับ</Button>}
      {o.status === "READY_FOR_PICKUP" && (o.riderId ? <>
        <div className="rounded-lg bg-surface p-2 text-xs"><p className="font-semibold">1. ตรวจป้ายคล้องคอไรเดอร์</p><p>ต้องเป็น <b>{rider?.name}</b> · รหัสบัตร <b>{rider?.badgeNo}</b></p>
          <label className="mt-1 flex items-center gap-2"><input type="checkbox" checked={badge} onChange={(e) => setBadge(e.target.checked)} />ป้ายคล้องคอตรงกับข้อมูลนี้</label></div>
        <p className="text-xs font-semibold">2. ตรวจ Order ID บนมือถือไรเดอร์ แล้วพิมพ์ที่นี่</p>
        <div className="flex gap-2"><Input className="h-9" placeholder={`เช่น ${o.no}`} value={no} onChange={(e) => setNo(e.target.value)} />
          <Button size="sm" className="shrink-0 whitespace-nowrap" onClick={() => act((d) => actions.merchantHandover(d, o.id, no, badge), "ส่งมอบให้ไรเดอร์แล้ว")}>ส่งมอบ</Button></div></>
        : <p className="text-xs text-warn">รอไรเดอร์คนใหม่มารับ</p>)}
      {["SEARCHING_RIDER", "AWAITING_FOOD_PAYMENT", "FOOD_PAID", "PREPARING", "READY_FOR_PICKUP"].includes(o.status) &&
        <button className="text-xs text-ink-muted underline" onClick={() => { const r = prompt(food?.status === "paid" ? "เหตุผลที่ยกเลิก (ลูกค้าจะได้รับเงินคืน)" : "เหตุผลที่ยกเลิก"); if (r) act((d) => actions.cancel(d, o.id, "merchant", r), "ยกเลิกแล้ว"); }}>ยกเลิกออเดอร์</button>}
    </CardBody></Card>
  );
}
