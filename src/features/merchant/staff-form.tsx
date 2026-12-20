"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addStaff } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

export const PERM_LABEL: Record<string, string> = { view_orders: "ดูออเดอร์", accept_orders: "รับออเดอร์", manage_menu: "จัดการเมนู", view_reports: "ดูรายงาน" };
export function StaffForm({ restaurantId }: { restaurantId: string }) {
  const [email, setEmail] = useState(""); const [perms, setPerms] = useState<string[]>(["view_orders", "accept_orders"]);
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  return (
    <Card><CardBody className="space-y-3">
      <p className="font-semibold">เพิ่มพนักงาน</p>
      <Field label="อีเมลบัญชี IM ของพนักงาน" hint="พนักงานต้องสมัครบัญชี IM ก่อน"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-3 text-sm">{Object.entries(PERM_LABEL).map(([k, l]) => (
        <label key={k} className="flex items-center gap-1.5"><input type="checkbox" className="accent-[#FF5A00]" checked={perms.includes(k)} onChange={(e) => setPerms(e.target.checked ? [...perms, k] : perms.filter((x) => x !== k))} />{l}</label>))}</div>
      <Button block loading={pending} disabled={!email.includes("@")} onClick={() => start(async () => {
        const r = await addStaff(restaurantId, email, perms); if (!r.ok) toast("error", r.error); else { toast("success", "เพิ่มพนักงานแล้ว"); setEmail(""); router.refresh(); } })}>เพิ่มพนักงาน</Button>
    </CardBody></Card>
  );
}
