"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createTicket, replyTicket } from "@/features/customer/actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

const CATS = { order: "ออเดอร์", payment: "การชำระเงิน", delivery: "การจัดส่ง", account: "บัญชี", restaurant: "ร้านค้า", rider: "ไรเดอร์", technical: "ระบบ/แอป", other: "อื่น ๆ" };

export function NewTicketForm({ role, orderId }: { role: string; orderId?: string }) {
  const [v, setV] = useState({ category: orderId ? "order" : "other", subject: "", body: "", order_id: orderId ?? "" });
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  return (
    <Card><CardBody>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => {
        const r = await createTicket(role, v);
        if (!r.ok) { toast("error", r.error); return; }
        toast("success", "ส่งเรื่องถึงทีม IM แล้ว"); setV({ ...v, subject: "", body: "" }); router.refresh();
      }); }}>
        <p className="font-semibold">แจ้งปัญหา / ติดต่อทีมงาน</p>
        <Field label="ประเภท"><Select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>
          {Object.entries(CATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        {orderId && <p className="text-xs text-ink-muted">อ้างอิงออเดอร์นี้โดยอัตโนมัติ</p>}
        <Field label="หัวข้อ" required><Input value={v.subject} maxLength={200} onChange={(e) => setV({ ...v, subject: e.target.value })} /></Field>
        <Field label="รายละเอียด" required><Textarea value={v.body} maxLength={4000} onChange={(e) => setV({ ...v, body: e.target.value })} /></Field>
        <Button type="submit" block loading={pending} disabled={v.subject.trim().length < 3 || v.body.trim().length < 5}>ส่งเรื่อง</Button>
      </form>
    </CardBody></Card>
  );
}

export function ReplyForm({ ticketId, path }: { ticketId: string; path: string }) {
  const [body, setBody] = useState(""); const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const r = await replyTicket(ticketId, body, path); if (!r.ok) toast("error", r.error); else { setBody(""); router.refresh(); } }); }}>
      <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="พิมพ์ข้อความ" maxLength={4000} />
      <Button type="submit" loading={pending} disabled={!body.trim()}>ส่ง</Button>
    </form>
  );
}
