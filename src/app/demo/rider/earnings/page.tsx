"use client";
import Link from "next/link";
import { ChevronLeft, Landmark } from "lucide-react";
import { useDemo } from "@/demo/store";
import { accountLabel, received, session } from "@/demo/engine";
import { time } from "@/demo/ui/parts";
import { StatCard } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { baht } from "@/lib/utils/format";
export default function DemoRiderEarnings() {
  const { s } = useDemo();
  const rd = s.riders.find((x) => x.id === s.actingRiderId)!;
  const b = received(s, "rider", rd.id);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2"><Link href="/demo/rider" aria-label="ย้อนกลับ" className="grid h-10 w-10 place-items-center rounded-full bg-white shadow-card"><ChevronLeft className="h-5 w-5" /></Link><h1 className="text-xl font-bold">รายได้ · {rd.name}</h1></div>
      <Card><CardBody className="flex items-center gap-3 text-sm"><Landmark className="h-6 w-6 text-brand" /><span><span className="text-ink-muted">ค่าส่งเข้าบัญชีที่ผูกไว้โดยตรง</span><br /><b>{accountLabel(rd.account)}</b></span></CardBody></Card>
      <div className="grid grid-cols-3 gap-2"><StatCard label="รับเข้าบัญชีแล้ว" value={baht(b.total)} tone="green" /><StatCard label="จำนวนรอบ" value={b.count} tone="blue" /><StatCard label="คืนลูกค้า" value={baht(b.refunded)} tone="red" /></div>
      <p className="text-xs text-ink-muted">ค่ารอบเต็มจำนวน ไม่หักเปอร์เซ็นต์ · ไม่ต้องกดถอน · IM ไม่พักเงิน · ค่าสมัคร {baht(s.settings.riderSignupFee)}: {rd.signupPaid ? "ชำระแล้ว" : "ยังไม่ชำระ"} · ค่าบริการ {baht(s.settings.riderMonthlyFee)}/เดือน: {rd.sub.status === "active" ? `ถึง ${new Date(rd.sub.until).toLocaleDateString("th-TH")}` : rd.sub.status === "expired" ? "หมดอายุ" : "-"} · บัตร {rd.badgeNo}</p>
      <Card><CardHeader title="ค่าส่งที่ได้รับ (QR ค่าส่ง)" /><CardBody><ul className="divide-y divide-line text-sm">
        {s.transfers.filter((x) => x.payeeType === "rider" && x.payeeId === rd.id).map((x) => <li key={x.id} className="flex justify-between py-1.5"><span>{time(x.at)} · {session(s, x.sessionId)?.txId}</span><span>{baht(x.amount)} <Badge tone="green">เข้าบัญชีแล้ว</Badge></span></li>)}
        {!b.count && <li className="text-ink-muted">ยังไม่มีรายการ</li>}
      </ul></CardBody></Card>
    </div>
  );
}
