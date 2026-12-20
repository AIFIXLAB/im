"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { grantAdmin } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
export function GrantAdminForm() {
  const [v, setV] = useState({ email: "", level: "support", reason: "" }); const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  return (
    <Card><CardBody className="grid gap-2 md:grid-cols-4 md:items-end">
      <Field label="อีเมลบัญชี IM"><Input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
      <Field label="ระดับ"><Select value={v.level} onChange={(e) => setV({ ...v, level: e.target.value })}><option value="manager">manager</option><option value="finance">finance</option><option value="support">support</option><option value="staff">staff</option></Select></Field>
      <Field label="เหตุผล"><Input value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} /></Field>
      <Button loading={pending} disabled={!v.email.includes("@") || !v.reason.trim()} onClick={() => start(async () => {
        const r = await grantAdmin(v.email, v.level, v.reason); if (!r.ok) toast("error", r.error); else { toast("success", "เพิ่มแอดมินแล้ว"); setV({ email: "", level: "support", reason: "" }); router.refresh(); } })}>เพิ่มแอดมิน</Button>
    </CardBody></Card>
  );
}
