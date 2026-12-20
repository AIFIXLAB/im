"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateTicket } from "./actions";
import { useToast } from "@/components/ui/toast";
export function TicketControls({ id, status, priority, assigned, staff }: { id: string; status: string; priority: string; assigned: string | null; staff: { id: string; name: string }[] }) {
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const set = (s: string | null, a: string | null, p: string | null) => start(async () => { const r = await updateTicket(id, s, a, p); r.ok ? router.refresh() : toast("error", r.error); });
  const cls = "h-9 rounded-lg border border-line bg-white px-2 text-sm";
  return (
    <div className="flex flex-wrap gap-2" aria-busy={pending}>
      <select className={cls} defaultValue={status} onChange={(e) => set(e.target.value, null, null)}>
        <option value="open">เปิด</option><option value="in_progress">กำลังดำเนินการ</option><option value="waiting_user">รอผู้แจ้ง</option><option value="resolved">แก้ไขแล้ว</option><option value="closed">ปิด</option></select>
      <select className={cls} defaultValue={assigned ?? ""} onChange={(e) => e.target.value && set(null, e.target.value, null)}>
        <option value="">มอบหมายเจ้าหน้าที่</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <select className={cls} defaultValue={priority} onChange={(e) => set(null, null, e.target.value)}>
        <option value="low">ต่ำ</option><option value="normal">ปกติ</option><option value="high">สูง</option><option value="urgent">ด่วน</option></select>
    </div>
  );
}
