"use client";
import { Crown, Landmark, Receipt, Signpost } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { accountLabel, actions, DAY, overdueBills, received, session, unbilled } from "@/demo/engine";
import { MerchantBar } from "@/demo/ui/merchant-bar";
import { QrCard, time } from "@/demo/ui/parts";
import { StatCard } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { baht, dateOnly } from "@/lib/utils/format";

const SIGN = { none: ["ได้รับเมื่อชำระเดือนแรก", "gray"], to_make: ["กำลังจัดทำ / รอส่ง", "yellow"], delivered: ["ได้รับแล้ว", "green"] } as const;

export default function DemoMerchantFinance() {
  const { s } = useDemo(); const act = useAct();
  const r = s.restaurants.find((x) => x.id === s.actingRestaurantId)!;
  const b = received(s, "merchant", r.id);
  const pct = s.settings.commissionPercent;
  const subQr = s.sessions.find((x) => x.type === "subscription" && x.restaurantId === r.id && (x.status === "pending" || x.status === "unknown"));
  const lastPaid = s.sessions.find((x) => x.type === "subscription" && x.restaurantId === r.id && x.status === "paid");
  const bills = s.bills.filter((x) => x.restaurantId === r.id);
  const overdue = overdueBills(s, r.id);
  const nowT = Date.now() + s.clockOffset;
  return (
    <div>
      <MerchantBar />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title={<span className="flex items-center gap-2"><Crown className="h-5 w-5 text-brand" />สมาชิกร้านค้า</span>} subtitle={`${baht(s.settings.merchantMonthlyFee)}/เดือน · ชำระตั้งแต่สมัคร (ไม่มีช่วงทดลอง)`} /><CardBody className="space-y-3">
          <p className="text-sm">สถานะ: <Badge tone={r.sub.status === "active" ? "blue" : "red"}>{r.sub.status === "unpaid" ? "ยังไม่ชำระเดือนแรก" : r.sub.status === "active" ? "สมาชิก" : "หมดอายุ"}</Badge>
            {r.sub.status !== "unpaid" && <> ใช้ได้ถึง {dateOnly(new Date(r.sub.until))}</>}
            {r.sub.status === "active" && <span className="text-ink-muted"> (อีก {Math.max(0, Math.ceil((r.sub.until - nowT) / DAY))} วัน)</span>}</p>
          {subQr ? <QrCard sess={subQr} title="QR ค่าสมาชิก (จ่ายให้ IM)" /> :
            <Button block onClick={() => act((d) => actions.subscriptionQr(d, r.id), "สร้าง QR ค่าสมาชิกแล้ว")}>{r.sub.status === "unpaid" ? "ชำระเดือนแรก" : "ต่ออายุ 1 เดือน"} · สร้าง QR {baht(s.settings.merchantMonthlyFee)}</Button>}
          {lastPaid && <p className="text-xs text-ink-muted">ชำระล่าสุด {time(lastPaid.paidAt)} · Tx {lastPaid.txId}</p>}
          <div className="flex items-center gap-2 rounded-xl bg-surface p-3 text-sm"><Signpost className="h-5 w-5 text-brand" /><span className="flex-1">ป้ายตั้งจุดรับของไรเดอร์<span className="block text-xs text-ink-muted">ตั้งหน้าร้านให้ไรเดอร์เห็นจุดรับอาหาร · รวมอยู่ในค่าสมัคร</span></span><Badge tone={SIGN[r.sign][1]}>{SIGN[r.sign][0]}</Badge></div>
        </CardBody></Card>
        <Card><CardHeader title={<span className="flex items-center gap-2"><Receipt className="h-5 w-5 text-brand" />ค่าบริการ {pct ?? 0}% ต่อออเดอร์</span>} subtitle={`คิดจากค่าอาหารที่ลูกค้าชำระสำเร็จ · ออกบิลทุกวันจันทร์ · ชำระภายใน ${s.settings.billGraceDays} วัน`} /><CardBody className="space-y-3">
          <div className="grid grid-cols-2 gap-2"><StatCard label="สะสมรอบนี้ (ยังไม่ออกบิล)" value={baht(unbilled(s, r.id), { decimals: true })} tone="blue" /><StatCard label="ค้างชำระ" value={baht(bills.filter((x) => x.status === "open").reduce((t, x) => t + x.amount, 0), { decimals: true })} tone={overdue.length ? "red" : "green"} /></div>
          {overdue.length > 0 && <p className="rounded-lg bg-danger-light p-2 text-xs text-danger">บิลเลยกำหนด ร้านหยุดรับออเดอร์ใหม่ชั่วคราว ชำระแล้วเปิดได้ทันที</p>}
          <ul className="divide-y divide-line text-sm">{bills.map((x) => { const q = session(s, x.sessionId); const live = q && (q.status === "pending" || q.status === "unknown"); return (
            <li key={x.id} className="py-2"><div className="flex items-center gap-2"><span className="flex-1"><b>{x.no}</b> · {x.orders} ออเดอร์<span className="block text-xs text-ink-muted">ถึงวันที่ {dateOnly(new Date(x.cutoff - 1))} · ครบกำหนด {dateOnly(new Date(x.dueAt))}</span></span>
              <b>{baht(x.amount, { decimals: true })}</b><Badge tone={x.status === "paid" ? "green" : x.dueAt <= nowT ? "red" : "yellow"}>{x.status === "paid" ? "ชำระแล้ว" : x.dueAt <= nowT ? "เลยกำหนด" : "รอชำระ"}</Badge></div>
              {x.status === "open" && (live ? <div className="mt-2"><QrCard sess={q} title={`QR ชำระบิล ${x.no}`} /></div> : <Button size="sm" className="mt-2" onClick={() => act((d) => actions.billQr(d, x.id), "สร้าง QR ชำระบิลแล้ว")}>ชำระบิลนี้</Button>)}</li>); })}
            {!bills.length && <li className="text-ink-muted">ยังไม่มีบิล{s.settings.billMinimum > 0 && ` · ยอดต่ำกว่า ${baht(s.settings.billMinimum)} จะยกไปรวมสัปดาห์ถัดไป`}</li>}</ul>
          <p className="text-xs text-ink-muted">ออเดอร์ที่ยกเลิกหรือคืนเงินลูกค้า ไม่คิดค่าบริการ · ไม่มีการหักจากเงินค่าอาหารของร้าน</p>
        </CardBody></Card>
      </div>
      <Card className="mt-4"><CardHeader title={<span className="flex items-center gap-2"><Landmark className="h-5 w-5 text-brand" />บัญชีรับเงินของร้าน</span>} subtitle="ค่าอาหารเข้าบัญชีนี้โดยตรงทันทีที่ลูกค้าชำระ — IM ไม่พักเงิน ไม่มีกระเป๋าเงินกลาง" /><CardBody className="space-y-3">
        <div className="rounded-xl border border-line bg-surface p-3 text-sm"><p className="text-ink-muted">บัญชีที่ผูกไว้</p><p className="font-semibold">{accountLabel(r.account)}</p></div>
        <div className="grid grid-cols-3 gap-2"><StatCard label="รับเข้าบัญชีแล้ว" value={baht(b.total)} tone="green" /><StatCard label="จำนวนรายการ" value={b.count} tone="blue" /><StatCard label="คืนเงินลูกค้า" value={baht(b.refunded)} tone="red" /></div>
        <ul className="divide-y divide-line text-sm">{s.transfers.filter((x) => x.payeeType === "merchant" && x.payeeId === r.id).map((x) => { const q = session(s, x.sessionId); return (
          <li key={x.id} className="flex justify-between py-1.5"><span>{time(x.at)} · Tx {q?.txId} · #{s.orders.find((o) => o.id === q?.orderId)?.no}</span><span>{baht(x.amount)}{x.providerFee > 0 && <span className="text-xs text-ink-muted"> (ค่าธรรมเนียมธนาคาร {baht(x.providerFee, { decimals: true })})</span>} <Badge tone="green">เข้าบัญชีแล้ว</Badge></span></li>); })}
          {!b.count && <li className="text-ink-muted">ยังไม่มีรายการ</li>}</ul>
      </CardBody></Card>
    </div>
  );
}
