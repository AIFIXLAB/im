"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { actions, balance, session } from "@/demo/engine";
import { time } from "@/demo/ui/parts";
import { StatCard } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { baht } from "@/lib/utils/format";
export default function DemoRiderEarnings() {
  const { s } = useDemo(); const act = useAct(); const [amt, setAmt] = useState("");
  const rd = s.riders.find((x) => x.id === s.actingRiderId)!;
  const b = balance(s, "rider", rd.id);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2"><Link href="/demo/rider" aria-label="ย้อนกลับ" className="grid h-10 w-10 place-items-center rounded-full bg-white shadow-card"><ChevronLeft className="h-5 w-5" /></Link><h1 className="text-xl font-bold">รายได้ · {rd.name}</h1></div>
      <div className="grid grid-cols-3 gap-2"><StatCard label="ถอนได้" value={baht(b.available)} tone="green" /><StatCard label="รอ Settlement" value={baht(b.pending)} tone="blue" /><StatCard label="ถอนแล้ว" value={baht(b.withdrawn)} tone="purple" /></div>
      <Card><CardBody className="space-y-2">
        <div className="flex gap-2"><Input type="number" placeholder="จำนวนที่ถอน" value={amt} onChange={(e) => setAmt(e.target.value)} />
          <Button onClick={() => { act((d) => actions.requestWithdrawal(d, "rider", rd.id, Number(amt)), "ส่งคำขอถอนเงินแล้ว"); setAmt(""); }}>ถอน</Button></div>
        <p className="text-xs text-ink-muted">ค่ารอบเต็มจำนวน ไม่หักเปอร์เซ็นต์ · ค่าดำเนินการถอน {baht(s.settings.withdrawalFee)}/ครั้ง</p>
      </CardBody></Card>
      <Card><CardHeader title="ค่าส่งที่ได้รับ (QR ค่าส่ง)" /><CardBody><ul className="divide-y divide-line text-sm">
        {s.settlements.filter((x) => x.payeeType === "rider" && x.payeeId === rd.id).map((x) => <li key={x.id} className="flex justify-between py-1.5"><span>{time(x.at)} · {session(s, x.sessionId)?.txId}</span><span>{baht(x.amount)} <Badge tone={x.status === "settled" ? "green" : "yellow"}>{x.status === "settled" ? "เข้าบัญชีแล้ว" : "รอ Settlement"}</Badge></span></li>)}
        {s.withdrawals.filter((w) => w.who === "rider" && w.ownerId === rd.id).map((w) => <li key={w.id} className="flex justify-between py-1.5"><span>{time(w.at)} · ถอน (ได้รับ {baht(w.net)})</span><Badge tone={w.status === "paid" ? "green" : "yellow"}>{w.status}</Badge></li>)}
      </ul></CardBody></Card>
    </div>
  );
}
