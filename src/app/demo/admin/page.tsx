"use client";
import { useState } from "react";
import { useAct, useDemo } from "@/demo/store";
import { actions, ACTIVE, customerStats, finance, overdueBills, session, subValid, unbilled, type DemoSettings, type SignStatus } from "@/demo/engine";
import { DStatus, time } from "@/demo/ui/parts";
import { QR_STATUS, QR_TYPE } from "@/demo/ui/labels";
import { StatCard } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { baht } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const TABS = ["ภาพรวม", "ออเดอร์", "ธุรกรรม QR", "เงินเข้าบัญชี · Refund", "บิลค่าบริการ · ป้าย", "ลูกค้า · โปรโมชัน", "Webhook · Logs", "ร้าน · ไรเดอร์", "ตั้งค่า · ทดสอบ"] as const;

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
      {tab === "เงินเข้าบัญชี · Refund" && <Money />}
      {tab === "บิลค่าบริการ · ป้าย" && <Bills />}
      {tab === "ลูกค้า · โปรโมชัน" && <Customers />}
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
      <h2 className="font-semibold">รายได้ IM</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="ค่าสมาชิกร้าน" value={baht(f.subscription)} tone="green" />
        <StatCard label={`ค่าบริการ ${s.settings.commissionPercent ?? 0}% (บิลที่ชำระแล้ว)`} value={baht(f.commission, { decimals: true })} tone="green" hint={`ค้างชำระ ${baht(f.commissionOutstanding, { decimals: true })} · ยังไม่ออกบิล ${baht(f.commissionUnbilled, { decimals: true })}`} />
        <StatCard label="ไรเดอร์ (สมัคร + รายเดือน)" value={baht(f.riderSignup + f.riderMonthly)} tone="green" hint={`สมัคร ${baht(f.riderSignup)} · รายเดือน ${baht(f.riderMonthly)}`} />
        <StatCard label="รวมรายได้ IM" value={baht(f.imRevenue, { decimals: true })} tone="green" hint={`ค่าธรรมเนียม QR ที่ IM จ่าย ${baht(f.providerFees, { decimals: true })} · สุทธิ ${baht(f.imNet, { decimals: true })}`} />
      </div>
      <p className="text-sm">ป้ายที่ต้องจัดทำ/ส่ง: ร้าน <b>{f.signsToMake.merchant}</b> ป้ายตั้ง · ไรเดอร์ <b>{f.signsToMake.rider}</b> ป้ายคล้องคอ</p>
      <h2 className="font-semibold">เงินที่ลูกค้าจ่ายตรงเข้าบัญชีร้าน/ไรเดอร์ (IM ไม่ได้พักเงิน)</h2>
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
    <Card><CardHeader title="ออเดอร์ทั้งหมด" action={<Input className="h-9 !w-64 max-w-full" placeholder="ค้นหา Order ID / Transaction ID" value={q} onChange={(e) => setQ(e.target.value)} />} /><CardBody>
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
      <select className={sel} value={type} onChange={(e) => setType(e.target.value)}><option value="">ทุกประเภท</option><option value="food">ค่าอาหาร</option><option value="delivery">ค่าส่ง</option><option value="subscription">ค่าสมาชิก</option><option value="commission">ค่าบริการรายสัปดาห์</option><option value="rider_signup">ค่าสมัครไรเดอร์</option><option value="rider_monthly">ค่าบริการไรเดอร์</option></select>
      <select className={sel} value={st} onChange={(e) => setSt(e.target.value)}><option value="">ทุกสถานะ</option><option value="paid">ชำระสำเร็จ</option><option value="pending">รอชำระ</option><option value="expired">หมดอายุ</option><option value="unknown">ไม่ทราบผล (ขัดข้อง)</option><option value="cancelled">ยกเลิก</option><option value="anomaly">ผิดปกติ / ชำระซ้ำ</option></select>
      <Input className="h-9 !w-52 max-w-full" placeholder="Order ID / Tx ID" value={q} onChange={(e) => setQ(e.target.value)} /></div>} />
      <CardBody>{!list.length ? <EmptyState title="ยังไม่มีธุรกรรม" /> : <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-sm">
        <thead className="text-left text-xs text-ink-muted"><tr><th className="py-2">Transaction ID</th><th>ประเภท</th><th>Order</th><th>เข้าบัญชีผู้รับ</th><th>ยอด</th><th>สร้าง</th><th>หมดอายุ</th><th>ชำระ</th><th>สถานะ</th><th>Provider Ref</th><th /></tr></thead>
        <tbody className="divide-y divide-line">{list.map((x) => (
          <tr key={x.id}><td className="py-2 font-mono text-xs">{x.txId}</td><td>{QR_TYPE[x.type]}</td><td>{s.orders.find((o) => o.id === x.orderId)?.no ?? "-"}</td><td className="text-xs">{x.payeeAccount}</td>
            <td>{baht(x.amount)}</td><td>{time(x.createdAt)}</td><td>{time(x.expiresAt)}</td><td>{time(x.paidAt)}</td>
            <td><Badge tone={QR_STATUS[x.status][1]}>{QR_STATUS[x.status][0]}</Badge>{x.anomaly && <Badge tone="red" className="ml-1">{x.anomaly}</Badge>}</td>
            <td className="font-mono text-[11px] text-ink-muted">{x.providerRef}</td>
            <td><Button size="sm" variant="ghost" onClick={() => act((d) => actions.verifyNow(d, x.id), "ตรวจสอบกับผู้ให้บริการแล้ว")}>ตรวจสอบ</Button></td></tr>))}</tbody>
      </table></div>}</CardBody></Card>
  );
}

function Money() {
  const { s } = useDemo(); const act = useAct();
  const name = (t: string, id: string) => (t === "merchant" ? s.restaurants.find((r) => r.id === id)?.name : t === "rider" ? s.riders.find((r) => r.id === id)?.name : "IM");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader title="เงินเข้าบัญชีผู้รับโดยตรง" subtitle="ไม่มีกระเป๋าเงินกลาง · IM ไม่พักเงินลูกค้า" /><CardBody><ul className="divide-y divide-line text-sm">{s.transfers.slice(0, 60).map((x) => (
        <li key={x.id} className="flex justify-between gap-2 py-1.5"><span>{name(x.payeeType, x.payeeId)}<span className="block text-xs text-ink-muted">{x.account} · {session(s, x.sessionId)?.txId}{x.providerFee > 0 && ` · ค่าธรรมเนียม ${baht(x.providerFee, { decimals: true })} (${x.payeeType === "platform" ? "IM จ่าย" : "หักจากผู้รับ"})`}</span></span><span className="shrink-0">{baht(x.amount)} <Badge tone="green">เข้าบัญชีแล้ว</Badge></span></li>))}
        {!s.transfers.length && <li className="text-ink-muted">ยังไม่มี</li>}</ul></CardBody></Card>
      <Card><CardHeader title="Refund" subtitle="เงินอยู่ในบัญชีผู้รับแล้ว จึงคืนจากบัญชีนั้นผ่านผู้ให้บริการ" /><CardBody><ul className="divide-y divide-line text-sm">{s.refunds.map((r) => (
        <li key={r.id} className="py-2"><div className="flex justify-between"><b>{baht(r.amount)}</b><Badge tone={r.status === "completed" ? "green" : "yellow"}>{r.status === "completed" ? "คืนแล้ว" : "รอคืน"}</Badge></div>
          <p className="text-xs text-ink-muted">{r.reason} · คืนจาก {r.from} · {session(s, r.sessionId)?.txId}</p>
          {r.status === "pending" && <Button size="sm" className="mt-1" onClick={() => act((d) => actions.completeRefund(d, r.id), "คืนเงินสำเร็จ (Mock)")}>ยืนยันคืนเงินแล้ว</Button>}</li>))}
        {!s.refunds.length && <li className="text-ink-muted">ไม่มี</li>}</ul></CardBody></Card>
    </div>
  );
}

const SIGN: Record<SignStatus, [string, "gray" | "yellow" | "green"]> = { none: ["ยังไม่ชำระ", "gray"], to_make: ["ต้องทำ/ส่ง", "yellow"], delivered: ["ส่งแล้ว", "green"] };

function Bills() {
  const { s } = useDemo(); const act = useAct(); const nowT = Date.now() + s.clockOffset;
  const shop = (id: string) => s.restaurants.find((r) => r.id === id)?.name;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="ค่าบริการสะสม (ยังไม่ออกบิล)" subtitle={`${s.settings.commissionPercent ?? 0}% ของค่าอาหารที่ชำระสำเร็จ · ออกบิลอัตโนมัติทุกวันจันทร์ 00:00`}
          action={<Button size="sm" variant="outline" onClick={() => act((d) => actions.runBillingNow(d), "ออกบิลแล้ว (ทดสอบ)")}>ออกบิลตอนนี้ (ทดสอบ)</Button>} /><CardBody>
          <ul className="divide-y divide-line text-sm">{s.restaurants.filter((r) => unbilled(s, r.id) !== 0).map((r) => <li key={r.id} className="flex justify-between py-1.5"><span>{r.name}</span><b>{baht(unbilled(s, r.id), { decimals: true })}</b></li>)}
            {!s.restaurants.some((r) => unbilled(s, r.id) !== 0) && <li className="text-ink-muted">ไม่มี</li>}</ul></CardBody></Card>
        <Card><CardHeader title="บิลทั้งหมด" subtitle={`ชำระภายใน ${s.settings.billGraceDays} วัน · เลยกำหนด = ร้านหยุดรับออเดอร์ใหม่`} /><CardBody>
          <ul className="divide-y divide-line text-sm">{s.bills.map((b) => <li key={b.id} className="flex items-center gap-2 py-1.5"><span className="flex-1"><b>{b.no}</b> · {shop(b.restaurantId)}<span className="block text-xs text-ink-muted">{b.orders} ออเดอร์ · ครบกำหนด {new Date(b.dueAt).toLocaleDateString("th-TH")}</span></span>
            <b>{baht(b.amount, { decimals: true })}</b><Badge tone={b.status === "paid" ? "green" : b.dueAt <= nowT ? "red" : "yellow"}>{b.status === "paid" ? "ชำระแล้ว" : b.dueAt <= nowT ? "เลยกำหนด" : "รอชำระ"}</Badge></li>)}
            {!s.bills.length && <li className="text-ink-muted">ยังไม่มีบิล</li>}</ul></CardBody></Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="ป้ายตั้งจุดรับของ (ร้าน)" subtitle="ร้านได้รับเมื่อชำระค่าสมาชิกเดือนแรก" /><CardBody><ul className="divide-y divide-line text-sm">{s.restaurants.map((r) => (
          <li key={r.id} className="flex items-center gap-2 py-1.5"><span className="flex-1">{r.name}</span><Badge tone={SIGN[r.sign][1]}>{SIGN[r.sign][0]}</Badge>
            {r.sign === "to_make" && <Button size="sm" variant="ghost" onClick={() => act((d) => actions.markSign(d, "merchant", r.id), "บันทึกส่งป้ายแล้ว")}>ส่งแล้ว</Button>}</li>))}</ul></CardBody></Card>
        <Card><CardHeader title="ป้ายคล้องคอ / บัตรไรเดอร์" subtitle="ไรเดอร์ต้องได้รับก่อนออนไลน์ · ร้านใช้ตรวจตอนรับอาหาร" /><CardBody><ul className="divide-y divide-line text-sm">{s.riders.map((r) => (
          <li key={r.id} className="flex items-center gap-2 py-1.5"><span className="flex-1">{r.name}<span className="block text-xs text-ink-muted">รหัส {r.badgeNo} · {r.phone} · ค่าสมัคร {r.signupPaid ? "ชำระแล้ว" : "ยังไม่ชำระ"} · รายเดือน {r.sub.status === "active" ? `ถึง ${new Date(r.sub.until).toLocaleDateString("th-TH")}` : r.sub.status === "expired" ? "หมดอายุ" : "-"}</span></span><Badge tone={SIGN[r.sign][1]}>{SIGN[r.sign][0]}</Badge>
            {r.sign === "to_make" && <Button size="sm" variant="ghost" onClick={() => act((d) => actions.markSign(d, "rider", r.id), "บันทึกส่งป้ายแล้ว")}>ส่งแล้ว</Button>}</li>))}</ul></CardBody></Card>
      </div>
    </div>
  );
}

function Customers() {
  const { s } = useDemo(); const act = useAct();
  const [text, setText] = useState(""); const [minOrders, setMin] = useState("0"); const [inactive, setInactive] = useState("");
  const rows = s.customers.map((c) => ({ c, st: customerStats(s, c.id) }));
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <Card><CardHeader title={`ลูกค้าทั้งหมด (${rows.length})`} subtitle="จำนวนครั้ง/ยอดรวมนับเฉพาะออเดอร์ที่ส่งสำเร็จ (รวมประวัติจำลองก่อนหน้า)" /><CardBody className="overflow-x-auto">
        <table className="w-full text-sm"><thead className="text-left text-xs text-ink-muted"><tr><th className="py-1">ลูกค้า</th><th>สั่งสำเร็จ</th><th>ยอดรวม</th><th>ล่าสุด</th><th>กำลังส่ง/ยกเลิก</th><th>รับข่าวสาร</th></tr></thead>
          <tbody className="divide-y divide-line">{rows.map(({ c, st }) => (
            <tr key={c.id}><td className="py-2"><b>{c.name}</b><span className="block text-xs text-ink-muted">{c.phone} · {c.email}</span></td>
              <td>{st.orders} ครั้ง</td><td>{baht(st.spent)}</td><td>{st.lastAt ? new Date(st.lastAt).toLocaleDateString("th-TH") : "-"}</td>
              <td>{st.inProgress}/{st.cancelled}</td><td><Badge tone={c.marketingConsent ? "green" : "gray"}>{c.marketingConsent ? "ยินยอม" : "ไม่ยินยอม"}</Badge></td></tr>))}</tbody></table>
      </CardBody></Card>
      <div className="space-y-4">
        <Card><CardHeader title="ส่งโปรโมชัน" subtitle="ส่งเป็นการแจ้งเตือนในแอป เฉพาะลูกค้าที่ยินยอมรับข่าวสาร" /><CardBody className="space-y-2 text-sm">
          <Textarea placeholder="เช่น ส่งฟรีวันนี้ ใช้โค้ด FREESHIP1" value={text} onChange={(e) => setText(e.target.value)} />
          <label className="flex items-center gap-2">สั่งสำเร็จอย่างน้อย<Input className="h-9 !w-20" type="number" min={0} value={minOrders} onChange={(e) => setMin(e.target.value)} />ครั้ง</label>
          <label className="flex items-center gap-2">ไม่ได้สั่งมาแล้ว<Input className="h-9 !w-20" type="number" min={0} placeholder="-" value={inactive} onChange={(e) => setInactive(e.target.value)} />วันขึ้นไป</label>
          <Button block onClick={() => { const n = act((d) => actions.sendPromotion(d, text, Number(minOrders) || 0, inactive === "" ? null : Number(inactive))); if (n) setText(""); }}>ส่งโปรโมชัน</Button>
        </CardBody></Card>
        <Card><CardHeader title="ประวัติการส่ง" /><CardBody><ul className="divide-y divide-line text-sm">{s.promotions.map((p) => (
          <li key={p.id} className="py-1.5"><b>{p.text}</b><span className="block text-xs text-ink-muted">{new Date(p.at).toLocaleString("th-TH")} · ส่งถึง {p.sent} คน · {p.target}</span></li>))}
          {!s.promotions.length && <li className="text-ink-muted">ยังไม่เคยส่ง</li>}</ul></CardBody></Card>
      </div>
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
        <li key={r.id} className="flex flex-wrap items-center gap-2 py-2"><span className="flex-1"><b>{r.name}</b><span className="block text-xs text-ink-muted">สมาชิก: {r.sub.status === "unpaid" ? "ยังไม่ชำระ" : `${r.sub.status} ถึง ${new Date(r.sub.until).toLocaleDateString("th-TH")}`}{overdueBills(s, r.id).length > 0 && " · บิลเลยกำหนด"}</span></span>
          <Badge tone={r.verification === "approved" ? "green" : r.verification === "pending" ? "yellow" : "red"}>{r.verification}</Badge>
          {r.verification === "pending" && <><Button size="sm" onClick={() => act((d) => actions.approveRestaurant(d, r.id, true, ""), "อนุมัติร้านแล้ว · รอร้านชำระค่าสมาชิกเดือนแรก")}>อนุมัติ</Button><Button size="sm" variant="ghost" onClick={() => act((d) => actions.approveRestaurant(d, r.id, false, "เอกสารไม่ครบ"))}>ไม่อนุมัติ</Button></>}
          {r.verification === "approved" && r.sub.status === "active" && <Button size="sm" variant="ghost" onClick={() => act((d) => actions.expireSubscription(d, r.id), "สมาชิกหมดอายุ (ทดสอบ)")}>ทำให้หมดอายุ</Button>}</li>))}</ul></CardBody></Card>
      <Card><CardHeader title="ไรเดอร์" /><CardBody><ul className="divide-y divide-line text-sm">{s.riders.map((r) => (
        <li key={r.id} className="flex items-center gap-2 py-2"><span className="flex-1">{r.name}</span><Badge tone={r.online ? "green" : "gray"}>{r.online ? "ออนไลน์" : "ออฟไลน์"}</Badge>
          {r.sub.status === "active" && <Button size="sm" variant="ghost" onClick={() => act((d) => actions.expireRiderSub(d, r.id), "ค่าบริการไรเดอร์หมดอายุ (ทดสอบ)")}>ทำให้หมดอายุ</Button>}
          <Button size="sm" variant="ghost" onClick={() => act((d) => actions.setRiderOnlineAdmin(d, r.id, !r.online))}>{r.online ? "ตั้งออฟไลน์" : "ตั้งออนไลน์"}</Button></li>))}</ul>
        <Button size="sm" variant="outline" className="mt-2" onClick={() => act((d) => d.riders.forEach((r) => (r.online = false)), "ไรเดอร์ทั้งหมดออฟไลน์ (ทดสอบไม่มีไรเดอร์)")}>ตั้งทุกคนออฟไลน์</Button>
      </CardBody></Card>
    </div>
  );
}

function Settings() {
  const { s, reset } = useDemo(); const act = useAct();
  const field = (k: keyof DemoSettings, label: string, hint?: string) => (
    <label key={k} className="flex items-center gap-3 border-t border-line py-2 text-sm"><span className="min-w-0 flex-1">{label}{hint && <span className="block text-xs text-ink-muted">{hint}</span>}</span>
      <Input className="h-9 !w-28 shrink-0" type="number" value={s.settings[k] == null ? "" : String(s.settings[k])} placeholder="ว่าง"
        onChange={(e) => act((d) => actions.updateSettings(d, { [k]: e.target.value === "" ? null : Number(e.target.value) } as Partial<DemoSettings>))} /></label>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader title="ตั้งค่าระบบ" subtitle="ทุกการแก้ไขบันทึกใน Admin Log" /><CardBody>
        {field("qrExpiryMinutes", "อายุ QR (นาที)", "QR ค่าอาหาร/ค่าส่ง/ค่าสมาชิก")}
        {field("riderMinFee", "ค่ารอบขั้นต่ำ (บาท)", "ค่าทดสอบ — รออนุมัติ · ว่าง = ระบบไม่รับออเดอร์")}
        {field("riderRatePerKm", "ค่ารอบต่อกิโลเมตร (บาท)")}
        {field("riderSearchTimeoutMin", "ยกเลิกเมื่อไม่มีไรเดอร์ภายใน (นาที)")}
        {field("merchantMonthlyFee", "ค่าสมาชิกร้าน/เดือน (บาท)", "ชำระตั้งแต่สมัคร ไม่มีช่วงทดลอง")}
        {field("commissionPercent", "ค่าบริการต่อออเดอร์ (%)", "คิดจากค่าอาหารที่ชำระสำเร็จ · ว่าง = ไม่เก็บ")}
        {field("billGraceDays", "ชำระบิลภายใน (วัน)", "นับจากวันจันทร์ที่ออกบิล")}
        {field("billMinimum", "ยอดบิลขั้นต่ำ (บาท)", "ต่ำกว่านี้ยกไปรวมสัปดาห์ถัดไป")}
        {field("riderSignupFee", "ค่าสมัครไรเดอร์ (บาท)", "รวมเดือนแรกและป้ายคล้องคอ")}
        {field("riderMonthlyFee", "ค่าบริการไรเดอร์/เดือน (บาท)", "เริ่มเดือนที่ 2 · หมดอายุ = ออนไลน์ไม่ได้")}
        {field("maxItemsPerOrder", "จำนวนรายการสูงสุดต่อออเดอร์", "1 ออเดอร์ = 1 ร้าน 1 ไรเดอร์ · ว่าง = ไม่จำกัด")}
        {field("providerFeePercent", "ค่าธรรมเนียมธนาคาร/ผู้ให้บริการ (%)", "ต้องตรวจสอบกับผู้ให้บริการจริง · ค่าอาหาร: ร้านจ่าย · ค่าส่ง: บวกให้ลูกค้า")}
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
