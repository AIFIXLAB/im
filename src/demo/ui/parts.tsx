"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Clock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { actions, type DemoState, type OrderStatus, type QrSession } from "../engine";
import { useAct, useClock, useDemo } from "../store";
import { LABEL, QR_STATUS, QR_TYPE, TONE } from "./labels";
import { baht } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export function DStatus({ status }: { status: OrderStatus }) {
  return <Badge tone={TONE[status]}>{LABEL[status]}</Badge>;
}
export const time = (t: number | null | undefined) => (t ? new Date(t).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "-");

/** Dynamic QR card — amount, payee, Tx ID, countdown, verified status + mock provider controls */
export function QrCard({ sess, showTools = true, title }: { sess: QrSession; showTools?: boolean; title?: string }) {
  const [img, setImg] = useState("");
  const t = useClock();
  const act = useAct();
  useEffect(() => { QRCode.toDataURL(sess.payload || sess.txId, { margin: 1, width: 240, color: { dark: "#202124" } }).then(setImg).catch(() => setImg("")); }, [sess.payload, sess.txId]);
  const left = Math.max(0, Math.floor((sess.expiresAt - t) / 1000));
  const live = sess.status === "pending" && left > 0;
  const [st, tone] = QR_STATUS[sess.status];
  return (
    <div className={cn("rounded-2xl border-2 bg-white p-4 shadow-card", live ? "border-brand" : sess.status === "paid" ? "border-success" : "border-line")}>
      <div className="flex items-center gap-2"><p className="flex-1 font-semibold">{title ?? `QR ${QR_TYPE[sess.type]}`}</p><Badge tone={tone}>{st}</Badge></div>
      <div className="mt-3 flex flex-col items-center">
        <div className="relative">
          {img ? <img src={img} alt={`QR ${sess.txId}`} className={cn("h-48 w-48 rounded-xl", !live && "opacity-25")} /> : <div className="h-48 w-48 rounded-xl bg-surface" />}
          {sess.status === "paid" && <span className="absolute inset-0 grid place-items-center"><ShieldCheck className="h-20 w-20 text-success" /></span>}
        </div>
        <p className="mt-2 text-3xl font-bold text-brand">{baht(sess.amount, { decimals: true })}</p>
        <p className="text-xs text-ink-muted">ผู้รับเงิน: {sess.payeeType === "merchant" ? "ร้านอาหาร" : sess.payeeType === "rider" ? "ไรเดอร์" : "IM (ค่าสมาชิก)"} · Tx {sess.txId}</p>
        {live && <p className="mt-1 flex items-center gap-1 text-sm font-medium text-danger"><Clock className="h-4 w-4" />หมดอายุใน {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>}
        {sess.status === "pending" && left === 0 && <p className="mt-1 text-sm text-ink-muted">หมดเวลา · กำลังตรวจสอบกับผู้ให้บริการ…</p>}
        {sess.status === "unknown" && <p className="mt-1 text-center text-sm text-danger">ผู้ให้บริการขัดข้อง — ยังไม่ทราบผล ระบบจะไม่ยกเลิกและไม่เรียกเก็บซ้ำ</p>}
        {sess.anomaly && <Badge tone="red" className="mt-1">{sess.anomaly === "DUPLICATE_PAYMENT" ? "ชำระซ้ำ · คืนเงินอัตโนมัติ" : "ชำระหลังยกเลิก · คืนเงิน"}</Badge>}
        <p className="mt-2 rounded-lg bg-warn-light px-2 py-1 text-center text-[11px] text-[#B7791F]">TEST QR — ไม่ใช่ PromptPay จริง สแกนจ่ายด้วยแอปธนาคารไม่ได้</p>
      </div>
      {showTools && (
        <details className="mt-3 rounded-xl bg-surface p-2 text-sm" open={live}>
          <summary className="cursor-pointer font-medium">🧪 จำลองผู้ให้บริการชำระเงิน</summary>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button size="sm" disabled={!live} onClick={() => act((d) => actions.payWithWebhook(d, sess.id), "ชำระสำเร็จ (Webhook ยืนยัน)")}>ลูกค้าจ่าย (Webhook)</Button>
            <Button size="sm" variant="outline" disabled={!live} onClick={() => act((d) => actions.payWithoutWebhook(d, sess.id), "จ่ายแล้ว แต่ Webhook ยังไม่มา")}>จ่ายแต่ Webhook ช้า</Button>
            <Button size="sm" variant="outline" disabled={!sess.paymentsAtProvider || sess.webhookReceived} onClick={() => act((d) => actions.sendLateWebhook(d, sess.id), "ส่ง Webhook ที่ล่าช้าแล้ว")}>ส่ง Webhook ที่ล่าช้า</Button>
            <Button size="sm" variant="outline" onClick={() => act((d) => actions.verifyNow(d, sess.id))}>ตรวจสถานะกับผู้ให้บริการ</Button>
            <Button size="sm" variant="ghost" disabled={sess.status !== "paid"} onClick={() => act((d) => actions.payTwice(d, sess.id), "จำลองจ่ายซ้ำแล้ว")}>ลูกค้าจ่ายซ้ำ</Button>
            <Button size="sm" variant="ghost" onClick={() => act((d) => actions.sendForgedWebhook(d, sess.id), "ส่ง Webhook ปลอมแล้ว")}>Webhook ปลอม</Button>
          </div>
        </details>
      )}
    </div>
  );
}

export function useAddress(s: DemoState) {
  return s.addresses.find((a) => a.id === s.selectedAddressId) ?? s.addresses[0];
}

export function NoticeList({ role, targetId }: { role: string; targetId: string }) {
  const { s } = useDemo();
  const list = s.notices.filter((n) => n.role === role && n.targetId === targetId).slice(0, 6);
  if (!list.length) return null;
  return (
    <div className="space-y-1.5">{list.map((n) => (
      <div key={n.id} className="flex gap-2 rounded-xl border border-brand/20 bg-brand-light/50 px-3 py-2 text-sm"><span className="flex-1">{n.text}</span><span className="text-xs text-ink-muted">{time(n.at)}</span></div>
    ))}</div>
  );
}
