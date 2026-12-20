"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addExpense } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
export function ExpenseForm() {
  const [v, setV] = useState({ category: "Hosting (Vercel)", amount: "", date: "", note: "" });
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Field label="หมวด"><Select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>
          {["Hosting (Vercel)", "Database (Supabase)", "Maps API", "Payment Gateway Fee", "SMS/แจ้งเตือน", "การตลาด", "เงินเดือน", "อื่น ๆ"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="จำนวน (บาท)"><Input type="number" min={0} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} /></Field>
        <Field label="วันที่"><Input type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></Field>
        <Field label="หมายเหตุ"><Input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></Field>
      </div>
      <Button block loading={pending} disabled={!(Number(v.amount) > 0)} onClick={() => start(async () => {
        const r = await addExpense(v.category, Number(v.amount), v.date, v.note); if (!r.ok) toast("error", r.error); else { toast("success", "บันทึกแล้ว"); setV({ ...v, amount: "", note: "" }); router.refresh(); } })}>บันทึกค่าใช้จ่าย</Button>
    </div>
  );
}
