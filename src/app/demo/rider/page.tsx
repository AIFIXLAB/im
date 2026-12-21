"use client";
import Link from "next/link";
import { BadgeCheck, MapPin, Navigation, Store, Wallet } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { actions, DAY, distanceKm, jobVisible, riderActiveOrder, riderSubValid, session } from "@/demo/engine";
import { DStatus, NoticeList, QrCard } from "@/demo/ui/parts";
import { MiniMap } from "@/components/maps/mini-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/common/states";
import { baht, km } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function DemoRider() {
  const { s } = useDemo(); const act = useAct();
  const rd = s.riders.find((x) => x.id === s.actingRiderId)!;
  const job = riderActiveOrder(s, rd.id);
  const done = s.orders.filter((o) => o.riderId === rd.id && o.status === "DELIVERED");
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <select aria-label="เลือกไรเดอร์" value={rd.id} onChange={(e) => act((d) => { d.actingRiderId = e.target.value; })} className="h-10 flex-1 rounded-xl border border-line bg-white px-3 font-semibold">
          {s.riders.map((r) => <option key={r.id} value={r.id}>{r.name} {r.online ? "🟢" : "⚪"}</option>)}
        </select>
        <button role="switch" aria-checked={rd.online} onClick={() => act((d) => actions.setOnline(d, rd.id, !rd.online), rd.online ? "ออฟไลน์แล้ว" : "ออนไลน์ พร้อมรับงาน")}
          className={cn("rounded-full px-4 py-2 text-sm font-semibold text-white", rd.online ? "bg-success" : "bg-ink-soft")}>{rd.online ? "ออนไลน์" : "ออฟไลน์"}</button>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-white p-3 shadow-card"><p className="text-xs text-ink-muted">รายได้</p><b>{baht(done.reduce((t, o) => t + o.riderFee, 0))}</b></div>
        <div className="rounded-2xl bg-white p-3 shadow-card"><p className="text-xs text-ink-muted">งานสำเร็จ</p><b>{done.length}</b></div>
        <Link href="/demo/rider/earnings" className="rounded-2xl bg-white p-3 shadow-card"><Wallet className="mx-auto h-4 w-4 text-brand" /><b className="text-sm text-brand">รายได้เข้าบัญชี</b></Link>
      </div>
      <NoticeList role="rider" targetId={rd.id} />
      {job ? <CurrentJob id={job.id} /> : !rd.signupPaid || rd.sign !== "delivered" ? <SignupGate /> : !riderSubValid(s, rd) ? <MonthlyCard /> : rd.sub.until - s.clockOffset - Date.now() < 3 * DAY ? <><MonthlyCard /><Jobs /></> : <Jobs />}
    </div>
  );
}

function Jobs() {
  const { s } = useDemo(); const act = useAct();
  const rd = s.riders.find((x) => x.id === s.actingRiderId)!;
  const jobs = s.orders.filter((o) => jobVisible(s, rd, o));
  return (
    <>
      {!rd.online ? <EmptyState title="คุณออฟไลน์อยู่" description="เปิดออนไลน์เมื่อพร้อม ระบบไม่บังคับรับงาน" /> : (
        <>
          <h2 className="font-bold">งานใหม่ใกล้คุณ</h2>
          {!jobs.length ? <EmptyState title="ยังไม่มีงาน" description="งานจะขึ้นเมื่อร้านกดรับออเดอร์ · รัศมีขยายอัตโนมัติถ้าไม่มีคนรับ" /> : jobs.map((o) => {
            const r = s.restaurants.find((x) => x.id === o.restaurantId)!;
            return (
              <Card key={o.id} className="border-2 border-brand/20"><CardBody className="space-y-2 text-sm">
                <div className="flex justify-between"><b className="text-brand">{o.needsRider ? "งานรับช่วงต่อ" : "งานใหม่"}</b><b className="text-2xl text-brand">{baht(o.riderFee)}</b></div>
                <p className="flex gap-2"><Store className="h-4 w-4 text-brand" />{r.name} ({km(distanceKm(rd.lat, rd.lng, r.lat, r.lng))})</p>
                <p className="flex gap-2"><MapPin className="h-4 w-4 text-danger" />ส่งระยะ {km(o.distanceKm)} · ย่าน{o.address.split(" ")[1] ?? ""}</p>
                <p className="text-xs text-ink-muted">ค่าส่งเก็บจากลูกค้าด้วย QR เมื่อถึงจุดส่ง · เต็มจำนวน ไม่ถูกหัก</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => act((d) => actions.riderSkip(d, o.id, rd.id))}>ข้าม</Button>
                  <Button onClick={() => act((d) => actions.riderAccept(d, o.id, rd.id), "รับงานแล้ว · สร้าง QR ค่าอาหารให้ลูกค้า")}>รับงาน</Button>
                </div>
              </CardBody></Card>);
          })}
        </>
      )}
    </>
  );
}

function MonthlyCard() {
  const { s } = useDemo(); const act = useAct();
  const rd = s.riders.find((x) => x.id === s.actingRiderId)!;
  const qr = s.sessions.find((x) => x.type === "rider_monthly" && x.refId === rd.id && (x.status === "pending" || x.status === "unknown"));
  const valid = riderSubValid(s, rd);
  return (
    <Card className={valid ? "" : "border-2 border-danger/40"}><CardBody className="space-y-2 text-sm">
      <p className="font-bold">ค่าบริการไรเดอร์ {baht(s.settings.riderMonthlyFee)}/เดือน</p>
      <p className={valid ? "text-warn" : "text-danger"}>{valid ? `ใช้งานได้ถึง ${new Date(rd.sub.until).toLocaleDateString("th-TH")} (ใกล้หมดอายุ)` : "หมดอายุแล้ว — ออนไลน์รับงานใหม่ไม่ได้"}</p>
      <p className="text-xs text-ink-muted">ช่วยดูแลระบบให้มีงานต่อเนื่อง · ค่ารอบยังได้เต็มทุกบาท ไม่หักเปอร์เซ็นต์</p>
      {qr ? <QrCard sess={qr} title="QR ค่าบริการไรเดอร์ (จ่ายให้ IM)" /> : <Button block onClick={() => act((d) => actions.riderMonthlyQr(d, rd.id), "สร้าง QR ค่าบริการแล้ว")}>ต่ออายุ 1 เดือน · สร้าง QR {baht(s.settings.riderMonthlyFee)}</Button>}
    </CardBody></Card>
  );
}

function SignupGate() {
  const { s } = useDemo(); const act = useAct();
  const rd = s.riders.find((x) => x.id === s.actingRiderId)!;
  const qr = s.sessions.find((x) => x.type === "rider_signup" && x.refId === rd.id && (x.status === "pending" || x.status === "unknown"));
  return (
    <Card><CardBody className="space-y-3 text-sm">
      <p className="font-bold">เปิดใช้งานบัญชีไรเดอร์</p>
      <p>ค่าสมัคร <b>{baht(s.settings.riderSignupFee)}</b> (รวมค่าบริการเดือนแรก และป้ายคล้องคอสำหรับแสดงให้ร้านตรวจตอนรับอาหาร) · เดือนถัดไป {baht(s.settings.riderMonthlyFee)}/เดือน · ไม่หักค่ารอบ</p>
      <ol className="space-y-1 text-xs">
        <li>{rd.signupPaid ? "✅" : "①"} ชำระค่าสมัคร</li>
        <li>{rd.sign === "delivered" ? "✅" : "②"} รับป้ายคล้องคอ (รหัส {rd.badgeNo}) {rd.sign === "to_make" && <Badge tone="yellow">กำลังจัดทำ / รอส่ง</Badge>}</li>
        <li>③ ออนไลน์รับงานได้</li>
      </ol>
      {!rd.signupPaid && (qr ? <QrCard sess={qr} title="QR ค่าสมัครไรเดอร์ (จ่ายให้ IM)" /> :
        <Button block onClick={() => act((d) => actions.riderSignupQr(d, rd.id), "สร้าง QR ค่าสมัครแล้ว")}>ชำระค่าสมัคร · สร้าง QR {baht(s.settings.riderSignupFee)}</Button>)}
      {rd.signupPaid && <p className="rounded-lg bg-info-light p-2 text-xs text-info">ชำระแล้ว รอรับป้ายคล้องคอจากทีมงาน IM แล้วจึงออนไลน์ได้</p>}
    </CardBody></Card>
  );
}

function CurrentJob({ id }: { id: string }) {
  const { s } = useDemo(); const act = useAct();
  const o = s.orders.find((x) => x.id === id)!;
  const r = s.restaurants.find((x) => x.id === o.restaurantId)!;
  const del = session(s, o.deliverySessionId);
  const toShop = ["AWAITING_FOOD_PAYMENT", "FOOD_PAID", "PREPARING", "READY_FOR_PICKUP"].includes(o.status);
  const target = toShop ? r : { lat: o.addressLat, lng: o.addressLng };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="font-bold">งานปัจจุบัน</h2><DStatus status={o.status} /></div>
      <MiniMap from={{ lat: r.lat, lng: r.lng }} to={{ lat: o.addressLat, lng: o.addressLng }} />
      <a href={`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`} target="_blank" rel="noopener noreferrer"
        className="flex h-11 items-center justify-center gap-2 rounded-xl bg-info font-semibold text-white"><Navigation className="h-5 w-5" />นำทางไป{toShop ? "ร้าน" : "ลูกค้า"}</a>
      <Card><CardBody className="space-y-1 text-sm">
        <p><b>{r.name}</b></p><p className="text-ink-muted">ส่งที่: {o.address}</p>
        {(() => { const c = s.customers.find((x) => x.id === o.customerId); return c && <p>ลูกค้า: <b>{c.name}</b> · <a className="whitespace-nowrap text-info underline" href={`tel:${c.phone.replace(/-/g, "")}`}>{c.phone}</a></p>; })()}
        {o.lines.map((l, i) => <p key={i}>{l.qty}x {l.name}</p>)}
        <p>ค่าส่ง (จ่ายให้คุณโดยตรง): <b className="text-brand">{baht(o.deliveryAmount)}</b></p>
      </CardBody></Card>
      {o.status === "AWAITING_FOOD_PAYMENT" && <p className="rounded-xl bg-warn-light p-3 text-sm">รอลูกค้าชำระ QR ค่าอาหาร — ร้านจะเริ่มทำอาหารเมื่อยืนยันการชำระแล้ว</p>}
      {["FOOD_PAID", "PREPARING"].includes(o.status) && <p className="rounded-xl bg-info-light p-3 text-sm text-info">ลูกค้าชำระแล้ว ร้านกำลังทำอาหาร เดินทางไปร้านได้ · มองหาป้ายตั้งจุดรับของ IM หน้าร้าน</p>}
      {o.status === "READY_FOR_PICKUP" && (
        <div className="rounded-2xl bg-ink p-5 text-center text-white">
          <p className="text-sm text-white/70">แสดง Order ID ให้ร้านตรวจ</p><p className="mt-1 text-4xl font-bold tracking-wider">{o.no}</p>
          <p className="mt-2 flex items-center justify-center gap-1 text-xs text-white/80"><BadgeCheck className="h-4 w-4" />คล้องป้ายบัตรไรเดอร์ให้ร้านเห็น · รหัส {s.riders.find((x) => x.id === o.riderId)?.badgeNo}</p>
          <p className="mt-1 text-xs text-white/70">ร้านตรวจป้ายคล้องคอและ Order ID นี้ แล้วติ๊กยืนยันส่งมอบอาหาร</p>
        </div>
      )}
      {o.status === "DELIVERING" && <Button block size="lg" onClick={() => act((d) => actions.riderArrived(d, o.id), "ถึงจุดส่งแล้ว")}>ถึงจุดส่งลูกค้าแล้ว</Button>}
      {o.status === "ARRIVED_AT_CUSTOMER" && <Button block size="lg" onClick={() => act((d) => actions.riderRequestDeliveryQr(d, o.id), "สร้าง QR ค่าส่งแล้ว ให้ลูกค้าสแกน")}>เรียกเก็บค่าส่ง (สร้าง QR {baht(o.deliveryAmount)})</Button>}
      {del && ["AWAITING_DELIVERY_PAYMENT", "DELIVERY_PAID"].includes(o.status) && <QrCard sess={del} title="ให้ลูกค้าสแกน QR ค่าส่ง" />}
      {o.status === "AWAITING_DELIVERY_PAYMENT" && <p className="text-center text-xs text-ink-muted">รอการยืนยันจากผู้ให้บริการชำระเงิน — ไรเดอร์ยืนยันรับเงินเองไม่ได้</p>}
      {o.status === "DELIVERY_PAID" && <Button block size="lg" variant="success" onClick={() => act((d) => actions.riderHandover(d, o.id), "ส่งสำเร็จ!")}>ส่งมอบอาหารแล้ว</Button>}
      {["AWAITING_FOOD_PAYMENT", "FOOD_PAID", "PREPARING", "READY_FOR_PICKUP"].includes(o.status) &&
        <button className="w-full text-sm text-ink-muted underline" onClick={() => { const x = prompt("เหตุผลที่ยกเลิกงาน (ก่อนรับอาหาร)"); if (x) act((d) => actions.riderCancel(d, o.id, x), "ยกเลิกงานแล้ว ระบบหาไรเดอร์ใหม่"); }}>ยกเลิกงาน</button>}
      {["DELIVERING", "ARRIVED_AT_CUSTOMER", "AWAITING_DELIVERY_PAYMENT"].includes(o.status) &&
        <button className="w-full text-sm text-ink-muted underline" onClick={() => { const x = prompt("แจ้งส่งไม่ได้ เพราะ"); if (x) act((d) => actions.riderReportFailed(d, o.id, x), "แจ้งแอดมินแล้ว"); }}>แจ้งส่งไม่ได้</button>}
      {o.issue && <Badge tone="red">{o.issue} — รอแอดมินจัดการ</Badge>}
    </div>
  );
}
