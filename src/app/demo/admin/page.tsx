"use client";
import { useState } from "react";
import { useAct, useDemo } from "@/demo/store";
import { actions, ACTIVE, finance, session, subValid, type DemoSettings } from "@/demo/engine";
import { DStatus, time } from "@/demo/ui/parts";
import { QR_STATUS, QR_TYPE } from "@/demo/ui/labels";
import { StatCard } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { baht } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const TABS = ["ภาพรวม", "ออเดอร์", "ธุรกรรม QR", "Refund · Settlement · ถอนเงิน", "Webhook · Logs", "ร้าน · ไรเดอร์", "ตั้งค่า · ทดสอบ"] as const;

export default function DemoAdmin() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("ภาพรวม");
  return (
    <div>
      <h1 className="mb-3 text-xl font-bold">ศูนย์ควบคุม IM (Demo)</h1>
      <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-card">
        {TABS.map((t) => <button key={t} onClick={() => setTab(t)} className={cn("shrink-0 rounded-lg px-3 py-1.5 text-sm", tab === t ? "bg-brand text-white" : "text-ink-muted")}>{t}</button>)}
      </div>
      {tab === "ภาพรวม" && <Overview />}
      {tab === "ออเดอร์" && <Orders />}
      {tab === "ธุรกรรม QR" && <Sessions />}
      {tab === "Refund · Settlement · ถอนเงิน" && <Money />}
      {tab === "Webhook · Logs" && <Logs />}
      {tab === "ร้าน · ไรเดอร์" && <People />}
      {tab === "ตั้งค่า · ทดสอบ" && <Settings />}
    </div>
  );
}

function Overview() {
  const { s } = useDemo(); const f = finance(s);
  const q = (t: string, st: string) => s.sessions.filter((x) => x.type === t && x.status === st).length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="ร้านเปิดอยู่" value={`${s.restaurants.filter((r) => r.open && subValid(s, r)).length}/${s.restaurants.length}`} />
        <StatCard label="ไรเดอร์ออนไลน์" value={`${s.riders.filter((r) => r.online).length}/${s.riders.length}`} tone="green" />
        <StatCard label="ออเดอร์กำลังดำเนินการ" value={s.orders.filter((o) => ACTIVE.includes(o.status)).length} tone="blue" />
        <StatCard label="สำเร็จ / ยกเลิก" value={`${s.orders.filter((o) => o.status === "DELIVERED").length} / ${s.orders.filter((o) => ["CANCELLED", "REJECTED"].includes(o.status)).length}`} tone="purple" />
      </div>
      <h2 className="font-semibold">รายได้ IM (เท่านั้น)</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="ค่าสมาชิกร้าน" value={baht(f.subscription)} tone="green" /><StatCard label="ค่าดำเนินการถอนเงิน" value={baht(f.withdrawalFees)} tone="green" />
        <StatCard label="ค่าธรรมเนียมผู้ให้บริการ (ต้นทุน)" value={baht(f.providerFees)} tone="red" /><StatCard label="สุทธิ" value={baht(f.imNet)} tone="green" />
      </div>
      <h2 className="font-semibold">เงินผ่านระบบ (ไม่ใช่รายได้ IM)</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="ค่าอาหาร → ร้าน" value={baht(f.food)} tone="blue" /><StatCard label="ค่าส่ง → ไรเดอร์" value={baht(f.delivery)} tone="purple" />
        <StatCard label="คืนเงินทั้งหมด" value={baht(f.refunds)} tone="red" hint={`รอดำเนินการ ${baht(f.refundsPending)}`} />
        <StatCard label="QR หมดอายุ (อาหาร/ส่ง)" value={`${q("food", "expired")} / ${q("delivery", "expired")}`} tone="red" />
      </div>
    </div>
  );
}

function Orders() {
  const { s } = useDemo(); const act = useAct(); const [q, setQ] = useState("");
  const list = s.orders.filter((o) => !q || o.no.includes(q.toUpperCase()) || s.sessions.some((x) => x.orderId === o.id && x.txId.includes(q.toUpperCase())));
  return (
    <Card><CardHeader title="ออเดอร์ทั้งหมด" action={<Input className="h-9 w-64" placeholder="ค้นหา Order ID / Transaction ID" value={q} onChange={(e) => setQ(e.target.value)} />} /><CardBody>
      {!list.length ? <EmptyState title="ไม่พบออเดอร์" /> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
        <thead className="text-left text-xs text-ink-muted"><tr><th className="py-2">Order</th><th>ร้าน</th><th>ไรเดอร์</th><th>QR อาหาร</th><th>QR ส่ง</th><th>สถานะ</th><th>ปัญหา</th><th /></tr></thead>
        <tbody className="divide-y divide-line">{list.map((o) => { const f = session(s, o.foodSessionId); const d = session(s, o.deliverySessionId); return (
          <tr key={o.id}><td className="py-2 font-semibold">#{o.no}<span className="block text-xs font-normal text-ink-muted">{time(o.placedAt)}</span></td>
            <td>{s.restaurants.find((r) => r.id === o.restaurantId)?.name}</td><td>{s.riders.find((r) => r.id === o.riderId)?.name ?? "-"}</td>
            <td>{f ? <Badge tone={QR_STATUS[f.status][1]}>{baht(f.amount)} {QR_STATUS[f.status][0]}</Badge> : "-"}</td>
            <td>{d ? <Badge tone={QR_STATUS[d.status][1]}>{baht(d.amount)} {QR_STATUS[d.status][0]}</Badge> : "-"}</td>
            <td><DStatus status={o.status} /></td><td>{o.issue ? <Badge tone="red">{o.issue}</Badge> : o.needsRider ? <Badge tone="orange">หาไรเดอร์ใหม่</Badge> : "-"}</td>
            <td>{ACTIVE.includes(o.status) && <Button size="sm" variant="ghost" onClick={() => { const r = prompt("เหตุผล (แอดมินยกเลิก)"); if (r) act((x) => actions.cancel(x, o.id, "admin", r), "ยกเลิกแล้ว"); }}>ยกเลิก</Button>}</td></tr>); })}</tbody>
      </table></div>}
    </CardBody></Card>
  );
}

function Sessions() {
  const { s } = useDemo(); const act = useAct();
  const [type, setType] = useState<string>(""); const [st, setSt] = useState<string>(""); const [q, setQ] = useState("");
  const list = s.sessions.filter((x) => (!type || x.type === type) && (!st || (st === "anomaly" ? x.anomaly : x.status === st))
    && (!q || x.txId.includes(q.toUpperCase()) || s.orders.find((o) => o.id === x.orderId)?.no.includes(q.toUpperCase())));
  const sel = "h-9 rounded-lg border border-line bg-white px-2 text-sm";
  return (
    <Card><CardHeader title={`ธุรกรรม QR (${list.length})`} action={<div className="flex flex-wrap gap-2">
      <select className={sel} value={type} onChange={(e) => setType(e.target.value)}><option value="">ทุกประเภท</option><option value="food">ค่าอาหาร</option><option value="delivery">ค่าส่ง</option><option value="subscription">ค่าสมาชิก</option></select>
      <select className={sel} value={st} onChange={(e) => setSt(e.target.value)}><option value="">ทุกสถานะ</option><option value="paid">ชำระสำเร็จ</option><option value="pending">รอชำระ</option><option value="expired">หมดอายุ</option><option value="unknown">ไม่ทราบผล (ขัดข้อง)</option><option value="cancelled">ยกเลิก</option><option value="anomaly">ผิดปกติ / ชำระซ้ำ</option></select>
      <Input className="h-9 w-52" placeholder="Order ID / Tx ID" value={q} onChange={(e) => setQ(e.target.value)} /></div>} />
      <CardBody>{!list.length ? <EmptyState title="ยังไม่มีธุรกรรม" /> : <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-sm">
        <thead className="text-left text-xs text-ink-muted"><tr><th className="py-2">Transaction ID</th><th>ประเภท</th><th>Order</th><th>ผู้รับเงิน</th><th>ยอด</th><th>สร้าง</th><th>หมดอายุ</th><th>ชำระ</th><th>สถานะ</th><th>Provider Ref</th><th /></tr></thead>
        <tbody className="divide-y divide-line">{list.map((x) => (
          <tr key={x.id}><td className="py-2 font-mono text-xs">{x.txId}</td><td>{QR_TYPE[x.type]}</td><td>{s.orders.find((o) => o.id === x.orderId)?.no ?? "-"}</td><td>{x.payeeType === "merchant" ? s.restaurants.find((r) => r.id === x.payeeId)?.name : x.payeeType === "rider" ? s.riders.find((r) => r.id === x.payeeId)?.name : "IM"}</td>
            <td>{baht(x.amount)}</td><td>{time(x.createdAt)}</td><td>{time(x.expiresAt)}</td><td>{time(x.paidAt)}</td>
            <td><Badge tone={QR_STATUS[x.status][1]}>{QR_STATUS[x.status][0]}</Badge>{x.anomaly && <Badge tone="red" className="ml-1">{x.anomaly}</Badge>}</td>
            <td className="font-mono text-[11px] text-ink-muted">{x.providerRef}</td>
            <td><Button size="sm" variant="ghost" onClick={() => act((d) => actions.verifyNow(d, x.id), "ตรวจสอบกับผู้ให้บริการแล้ว")}>ตรวจสอบ</Button></td></tr>))}</tbody>
      </table></div>}</CardBody></Card>
  );
}

function Money() {
  const { s } = useDemo(); const act = useAct();
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card><CardHeader title="Refund" /><CardBody><ul className="divide-y divide-line text-sm">{s.refunds.map((r) => (
        <li key={r.id} className="py-2"><div className="flex justify-between"><b>{baht(r.amount)}</b><Badge tone={r.status === "completed" ? "green" : "yellow"}>{r.status === "completed" ? "คืนแล้ว" : "รอคืน"}</Badge></div>
          <p className="text-xs text-ink-muted">{r.reason} · {session(s, r.sessionId)?.txId}</p>
          {r.status === "pending" && <Button size="sm" className="mt-1" onClick={() => act((d) => actions.completeRefund(d, r.id), "คืนเงินสำเร็จ (Mock)")}>ดำเนินการคืนเงิน</Button>}</li>))}
        {!s.refunds.length && <li className="text-ink-muted">ไม่มี</li>}</ul></CardBody></Card>
      <Card><CardHeader title="Settlement" action={<Button size="sm" onClick={() => act((d) => actions.settleAll(d), "Settle แล้ว")}>Settle ที่ค้างทั้งหมด</Button>} /><CardBody><ul className="divide-y divide-line text-sm">{s.settlements.slice(0, 40).map((x) => (
        <li key={x.id} className="flex justify-between py-1.5"><span>{x.payeeType === "merchant" ? s.restaurants.find((r) => r.id === x.payeeId)?.name : x.payeeType === "rider" ? s.riders.find((r) => r.id === x.payeeId)?.name : "IM"}<span className="block text-xs text-ink-muted">{session(s, x.sessionId)?.txId}{x.providerFee > 0 && ` · fee ${baht(x.providerFee)}`}</span></span><span>{baht(x.amount)} <Badge tone={x.status === "settled" ? "green" : "yellow"}>{x.status}</Badge></span></li>))}
        {!s.settlements.length && <li className="text-ink-muted">ไม่มี</li>}</ul></CardBody></Card>
      <Card><CardHeader title="คำขอถอนเงิน" subtitle={`ค่าดำเนินการ ${baht(s.settings.withdrawalFee)}/ครั้ง = รายได้ IM`} /><CardBody><ul className="divide-y divide-line text-sm">{s.withdrawals.map((w) => (
        <li key={w.id} className="py-2"><div className="flex justify-between"><span>{w.who === "merchant" ? s.restaurants.find((r) => r.id === w.ownerId)?.name : s.riders.find((r) => r.id === w.ownerId)?.name} · {baht(w.amount)}</span><Badge tone={w.status === "paid" ? "green" : w.status === "pending" ? "yellow" : "red"}>{w.status}</Badge></div>
          <p className="text-xs text-ink-muted">โอนจริง {baht(w.net)} · ค่าดำเนินการ {baht(w.fee)}</p>
          {w.status === "pending" && <div className="mt-1 flex gap-2"><Button size="sm" onClick={() => act((d) => actions.processWithdrawal(d, w.id, true), "บันทึกโอนแล้ว")}>อนุมัติ/โอน</Button><Button size="sm" variant="ghost" onClick={() => act((d) => actions.processWithdrawal(d, w.id, false))}>ปฏิเสธ</Button></div>}</li>))}
        {!s.withdrawals.length && <li className="text-ink-muted">ไม่มี</li>}</ul></CardBody></Card>
    </div>
  );
}

function Logs() {
  const { s } = useDemo(); const [kind, setKind] = useState("");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader title="Webhook Logs" /><CardBody><ul className="divide-y divide-line text-xs">{s.webhooks.map((w) => (
        <li key={w.id} className="py-1.5"><div className="flex justify-between"><span className="font-mono">{w.eventId}</span><span>{time(w.at)}</span></div>
          <p>{w.event} · {w.txId} · <Badge tone={!w.signatureValid ? "red" : w.duplicate ? "gray" : "green"}>{!w.signatureValid ? "signature ไม่ถูกต้อง" : w.duplicate ? "ซ้ำ" : "valid"}</Badge> {w.result}</p></li>))}
        {!s.webhooks.length && <li className="text-ink-muted">ยังไม่มี</li>}</ul></CardBody></Card>
      <Card><CardHeader title="Payment / Event / Error / Admin Logs" action={<select className="h-9 rounded-lg border border-line px-2 text-sm" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">ทั้งหมด</option><option value="payment">payment</option><option value="event">event</option><option value="error">error</option><option value="admin">admin (audit)</option></select>} />
        <CardBody><ul className="max-h-[520px] divide-y divide-line overflow-y-auto text-xs">{s.logs.filter((l) => !kind || l.kind === kind).map((l) => (
          <li key={l.id} className="flex gap-2 py-1.5"><span className="w-16 shrink-0 text-ink-muted">{time(l.at)}</span><Badge tone={l.kind === "error" ? "red" : l.kind === "payment" ? "blue" : l.kind === "admin" ? "purple" : "gray"}>{l.kind}</Badge><span>{l.text}</span></li>))}</ul></CardBody></Card>
    </div>
  );
}

function People() {
  const { s } = useDemo(); const act = useAct();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader title="ร้านค้า" /><CardBody><ul className="divide-y divide-line text-sm">{s.restaurants.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-2 py-2"><span className="flex-1"><b>{r.name}</b><span className="block text-xs text-ink-muted">สมาชิก: {r.sub.status} ถึง {new Date(r.sub.until).toLocaleDateString("th-TH")}</span></span>
          <Badge tone={r.verification === "approved" ? "green" : r.verification === "pending" ? "yellow" : "red"}>{r.verification}</Badge>
          {r.verification === "pending" && <><Button size="sm" onClick={() => act((d) => actions.approveRestaurant(d, r.id, true, ""), "อนุมัติร้านแล้ว · เริ่มทดลองใช้")}>อนุมัติ</Button><Button size="sm" variant="ghost" onClick={() => act((d) => actions.approveRestaurant(d, r.id, false, "เอกสารไม่ครบ"))}>ไม่อนุมัติ</Button></>}
          {r.verification === "approved" && r.sub.status !== "expired" && <Button size="sm" variant="ghost" onClick={() => act((d) => actions.expireSubscription(d, r.id), "สมาชิกหมดอายุ (ทดสอบ)")}>ทำให้หมดอายุ</Button>}</li>))}</ul></CardBody></Card>
      <Card><CardHeader title="ไรเดอร์" /><CardBody><ul className="divide-y divide-line text-sm">{s.riders.map((r) => (
        <li key={r.id} className="flex items-center gap-2 py-2"><span className="flex-1">{r.name}</span><Badge tone={r.online ? "green" : "gray"}>{r.online ? "ออนไลน์" : "ออฟไลน์"}</Badge>
          <Button size="sm" variant="ghost" onClick={() => act((d) => actions.setRiderOnlineAdmin(d, r.id, !r.online))}>{r.online ? "ตั้งออฟไลน์" : "ตั้งออนไลน์"}</Button></li>))}</ul>
        <Button size="sm" variant="outline" className="mt-2" onClick={() => act((d) => d.riders.forEach((r) => (r.online = false)), "ไรเดอร์ทั้งหมดออฟไลน์ (ทดสอบไม่มีไรเดอร์)")}>ตั้งทุกคนออฟไลน์</Button>
      </CardBody></Card>
    </div>
  );
}

function Settings() {
  const { s, reset } = useDemo(); const act = useAct();
  const field = (k: keyof DemoSettings, label: string, hint?: string) => (
    <label key={k} className="flex items-center gap-3 border-t border-line py-2 text-sm"><span className="flex-1">{label}{hint && <span className="block text-xs text-ink-muted">{hint}</span>}</span>
      <Input className="h-9 w-28" type="number" value={s.settings[k] == null ? "" : String(s.settings[k])} placeholder="ว่าง"
        onChange={(e) => act((d) => actions.updateSettings(d, { [k]: e.target.value === "" ? null : Number(e.target.value) } as Partial<DemoSettings>))} /></label>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader title="ตั้งค่าระบบ" subtitle="ทุกการแก้ไขบันทึกใน Admin Log" /><CardBody>
        {field("qrExpiryMinutes", "อายุ QR (นาที)", "QR ค่าอาหาร/ค่าส่ง/ค่าสมาชิก")}
        {field("riderMinFee", "ค่ารอบขั้นต่ำ (บาท)", "ค่าทดสอบ — รออนุมัติ · ว่าง = ระบบไม่รับออเดอร์")}
        {field("riderRatePerKm", "ค่ารอบต่อกิโลเมตร (บาท)")}
        {field("riderSearchTimeoutMin", "ยกเลิกเมื่อไม่มีไรเดอร์ภายใน (นาที)")}
        {field("withdrawalFee", "ค่าดำเนินการถอนเงิน (บาท)")}
        {field("merchantMonthlyFee", "ค่าสมาชิกร้าน/เดือน (บาท)")}
        {field("providerFeePercent", "ค่าธรรมเนียมผู้ให้บริการ (%)", "ต้องตรวจสอบกับผู้ให้บริการจริง · ต้นทุน IM")}
        {field("maxDeliveryKm", "ระยะส่งสูงสุด (กม.)")}
      </CardBody></Card>
      <Card><CardHeader title="เครื่องมือทดสอบ" /><CardBody className="space-y-3 text-sm">
        <div className="flex items-center gap-3 rounded-xl bg-surface p-3"><span className="flex-1"><b>ผู้ให้บริการชำระเงินขัดข้อง</b><span className="block text-xs text-ink-muted">QR สร้างไม่ได้ · QR ที่หมดเวลาจะเป็น “ไม่ทราบผล” และไม่ถูกยกเลิก</span></span>
          <Button size="sm" variant={s.settings.providerDown ? "danger" : "outline"} onClick={() => act((d) => actions.updateSettings(d, { providerDown: !s.settings.providerDown }))}>{s.settings.providerDown ? "ขัดข้องอยู่ · กดเพื่อกู้คืน" : "จำลองขัดข้อง"}</Button></div>
        <div className="rounded-xl bg-surface p-3"><b>เลื่อนเวลา</b><span className="block text-xs text-ink-muted">ใช้ทดสอบ QR หมดอายุ / ไม่มีไรเดอร์ / สมาชิกหมดอายุ (ตอนนี้ +{Math.round(s.clockOffset / 60000)} นาที)</span>
          <div className="mt-2 flex flex-wrap gap-2">{[5, 11, 20, 60 * 24].map((m) => <Button key={m} size="sm" variant="outline" onClick={() => act((d) => actions.timeTravel(d, m), `เลื่อนเวลา +${m} นาที`)}>+{m >= 60 ? `${m / 60} ชม.` : `${m} นาที`}</Button>)}</div></div>
        <Button variant="danger" block onClick={() => confirm("รีเซ็ตข้อมูลจำลองทั้งหมด?") && reset()}>รีเซ็ตข้อมูลทดสอบทั้งหมด</Button>
        <p className="text-xs text-ink-muted">โหมดสาธิตเก็บข้อมูลในเบราว์เซอร์นี้เท่านั้น — ไม่มีเงินจริง ไม่มีการเชื่อมต่อธนาคาร</p>
      </CardBody></Card>
    </div>
  );
}
