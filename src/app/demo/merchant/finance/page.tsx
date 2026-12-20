"use client";
import { useState } from "react";
import { Crown } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { actions, balance, DAY, session } from "@/demo/engine";
import { MerchantBar } from "@/demo/ui/merchant-bar";
import { QrCard, time } from "@/demo/ui/parts";
import { StatCard } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { baht, dateOnly } from "@/lib/utils/format";

export default function DemoMerchantFinance() {
  const { s } = useDemo(); const act = useAct();
  const r = s.restaurants.find((x) => x.id === s.actingRestaurantId)!;
  const b = balance(s, "merchant", r.id);
  const [amt, setAmt] = useState("");
  const subQr = s.sessions.find((x) => x.type === "subscription" && x.restaurantId === r.id && (x.status === "pending" || x.status === "unknown"));
  const lastPaid = s.sessions.find((x) => x.type === "subscription" && x.restaurantId === r.id && x.status === "paid");
  return (
    <div>
      <MerchantBar />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title={<span className="flex items-center gap-2"><Crown className="h-5 w-5 text-brand" />สมาชิกร้านค้า</span>} subtitle={`${baht(s.settings.merchantMonthlyFee)}/เดือน · ทดลอง ${s.settings.trialDays} วัน · ไม่มี GP`} /><CardBody className="space-y-3">
          <p className="text-sm">สถานะ: <Badge tone={r.sub.status === "expired" ? "red" : r.sub.status === "trial" ? "yellow" : "blue"}>{r.sub.status === "trial" ? "ทดลองใช้" : r.sub.status === "active" ? "สมาชิก" : "หมดอายุ"}</Badge> ใช้ได้ถึง {dateOnly(new Date(r.sub.until))}
            {r.sub.status !== "expired" && <span className="text-ink-muted"> (อีก {Math.max(0, Math.ceil((r.sub.until - Date.now() - s.clockOffset) / DAY))} วัน)</span>}</p>
          {subQr ? <QrCard sess={subQr} title="QR ค่าสมาชิก (จ่ายให้ IM)" /> :
            <Button block onClick={() => act((d) => actions.subscriptionQr(d, r.id), "สร้าง QR ค่าสมาชิกแล้ว")}>ต่ออายุ 1 เดือน · สร้าง QR {baht(s.settings.merchantMonthlyFee)}</Button>}
          {lastPaid && <p className="text-xs text-ink-muted">ชำระล่าสุด {time(lastPaid.paidAt)} · Tx {lastPaid.txId}</p>}
          <p className="text-xs text-ink-muted">ไม่มีการหักค่าสมาชิกจากยอดขายอัตโนมัติ · ชำระล่วงหน้าต่อจากวันหมดอายุเดิม</p>
        </CardBody></Card>
        <Card><CardHeader title="ยอดเงินร้าน" subtitle="ค่าอาหารเข้าบัญชีร้านผ่านผู้ให้บริการชำระเงิน (Settlement)" /><CardBody className="space-y-3">
          <div className="grid grid-cols-3 gap-2"><StatCard label="ถอนได้" value={baht(b.available)} tone="green" /><StatCard label="รอ Settlement" value={baht(b.pending)} tone="blue" /><StatCard label="ถอนแล้ว" value={baht(b.withdrawn)} tone="purple" /></div>
          <div className="flex gap-2"><Input type="number" placeholder="จำนวนที่ถอน" value={amt} onChange={(e) => setAmt(e.target.value)} />
            <Button onClick={() => { act((d) => actions.requestWithdrawal(d, "merchant", r.id, Number(amt)), "ส่งคำขอถอนเงินแล้ว"); setAmt(""); }}>ถอนเงิน</Button></div>
          <p className="text-xs text-ink-muted">ค่าดำเนินการถอน {baht(s.settings.withdrawalFee)}/ครั้ง (รายได้ IM) · ถอนได้เฉพาะยอดที่ Settlement แล้ว (ให้แอดมินกด Settle ในหน้าแอดมิน)</p>
          <ul className="divide-y divide-line text-sm">{s.withdrawals.filter((w) => w.who === "merchant" && w.ownerId === r.id).map((w) => (
            <li key={w.id} className="flex justify-between py-1.5"><span>{time(w.at)} · ถอน {baht(w.amount)} (ได้รับ {baht(w.net)})</span><Badge tone={w.status === "paid" ? "green" : w.status === "pending" ? "yellow" : "red"}>{w.status}</Badge></li>))}</ul>
        </CardBody></Card>
      </div>
      <Card className="mt-4"><CardHeader title="รายการรับเงินค่าอาหาร" /><CardBody>
        <ul className="divide-y divide-line text-sm">{s.settlements.filter((x) => x.payeeType === "merchant" && x.payeeId === r.id).map((x) => { const q = session(s, x.sessionId); return (
          <li key={x.id} className="flex justify-between py-1.5"><span>{time(x.at)} · Tx {q?.txId}</span><span>{baht(x.amount)} <Badge tone={x.status === "settled" ? "green" : "yellow"}>{x.status === "settled" ? "เข้าบัญชีแล้ว" : "รอ Settlement"}</Badge></span></li>); })}</ul>
      </CardBody></Card>
    </div>
  );
}
