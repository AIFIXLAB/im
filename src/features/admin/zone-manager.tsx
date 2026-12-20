"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveZone } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

type Zone = { id?: string; name: string; center_lat: number | null; center_lng: number | null; radius_km: number; max_delivery_km: number | null; min_rider_fee: number | null; is_active: boolean };
export function ZoneManager({ zones, stats, globalMinFee, globalMaxKm }: { zones: Zone[]; stats: Record<string, { restaurants: number; open: number; riders: number; online: number }>; globalMinFee: number | null; globalMaxKm: number | null }) {
  const [edit, setEdit] = useState<Zone | null>(null);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        {zones.map((z) => { const s = stats[z.id!]; return (
          <Card key={z.id}><CardBody>
            <div className="flex items-center gap-2"><b className="flex-1">{z.name}</b><Badge tone={z.is_active ? "green" : "gray"}>{z.is_active ? "เปิดใช้งาน" : "ปิด"}</Badge><Button size="sm" variant="outline" onClick={() => setEdit(z)}>แก้ไข</Button></div>
            <p className="mt-1 text-sm text-ink-muted">ศูนย์กลาง {z.center_lat ?? "?"}, {z.center_lng ?? "?"} · รัศมี {z.radius_km} กม. · ส่งไกลสุด {z.max_delivery_km ?? globalMaxKm ?? "ไม่กำหนด"} กม. · ค่ารอบขั้นต่ำ {z.min_rider_fee ?? globalMinFee ?? "ยังไม่กำหนด"} บาท</p>
            <p className="mt-1 text-sm">ร้าน {s?.restaurants ?? 0} (เปิด {s?.open ?? 0}) · ไรเดอร์ {s?.riders ?? 0} (ออนไลน์ {s?.online ?? 0})</p>
            {z.center_lat != null && <a className="text-xs text-brand" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${z.center_lat},${z.center_lng}`}>ดูศูนย์กลางบนแผนที่</a>}
          </CardBody></Card>); })}
        <Button onClick={() => setEdit({ name: "", center_lat: null, center_lng: null, radius_km: 5, max_delivery_km: null, min_rider_fee: null, is_active: false })}>+ เพิ่มพื้นที่</Button>
      </div>
      {edit && <ZoneForm z={edit} onDone={() => setEdit(null)} />}
    </div>
  );
}
function ZoneForm({ z, onDone }: { z: Zone; onDone: () => void }) {
  const s = (v: number | null) => (v == null ? "" : String(v));
  const [v, setV] = useState({ name: z.name, center_lat: s(z.center_lat), center_lng: s(z.center_lng), radius_km: s(z.radius_km), max_delivery_km: s(z.max_delivery_km), min_rider_fee: s(z.min_rider_fee), is_active: z.is_active, reason: "" });
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const f = (k: keyof typeof v, label: string, hint?: string) => <Field label={label} hint={hint}><Input value={v[k] as string} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>;
  return (
    <Card><CardBody className="space-y-3">
      <p className="font-semibold">{z.id ? "แก้ไขพื้นที่" : "เพิ่มพื้นที่"}</p>
      {f("name", "ชื่อพื้นที่")}
      <div className="grid grid-cols-2 gap-2">{f("center_lat", "ละติจูดศูนย์กลาง")}{f("center_lng", "ลองจิจูดศูนย์กลาง")}</div>
      <div className="grid grid-cols-3 gap-2">{f("radius_km", "รัศมี (กม.)")}{f("max_delivery_km", "ส่งไกลสุด (กม.)", "ว่าง = ค่าระบบ")}{f("min_rider_fee", "ค่ารอบขั้นต่ำ (บาท)", "ว่าง = ค่าระบบ")}</div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#FF5A00]" checked={v.is_active} onChange={(e) => setV({ ...v, is_active: e.target.checked })} />เปิดใช้งานพื้นที่ (ต้องมีพิกัดศูนย์กลาง)</label>
      {f("reason", "เหตุผลการเปลี่ยนแปลง (บันทึก Audit Log)")}
      <div className="flex gap-2"><Button variant="outline" onClick={onDone}>ยกเลิก</Button>
        <Button className="flex-1" loading={pending} disabled={!v.reason.trim()} onClick={() => start(async () => {
          const { reason, ...rest } = v; const r = await saveZone({ id: z.id, ...rest }, reason);
          if (!r.ok) toast("error", r.error); else { toast("success", "บันทึกพื้นที่แล้ว"); onDone(); router.refresh(); } })}>บันทึก</Button></div>
    </CardBody></Card>
  );
}
