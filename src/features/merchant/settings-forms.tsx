"use client";
import Image from "next/image";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { saveHours, saveRestaurantSettings, updateRestaurantImage } from "./actions";
import { getBrowserClient } from "@/lib/supabase/client";
import { validateUpload } from "@/lib/validations/schemas";
import { FOOD_PLACEHOLDER } from "@/features/customer/category-icons";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { Restaurant } from "@/types/domain";

const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
type H = { day_of_week: number | null; special_date: string | null; open_time: string | null; close_time: string | null; is_closed: boolean; note: string | null };

export function RestaurantSettings({ r, userId, hours, canEditInfo, canEditHours, email }: { r: Restaurant; userId: string; hours: H[]; canEditInfo: boolean; canEditHours: boolean; email: string | null }) {
  const [info, setInfo] = useState({ name: r.name, description: r.description ?? "", phone: r.phone ?? "", address_line: r.address_line ?? "", default_prep_minutes: String(r.default_prep_minutes) });
  const [weekly, setWeekly] = useState(DAYS.map((_, d) => {
    const h = hours.find((x) => x.day_of_week === d);
    return { day_of_week: d, open_time: h?.open_time?.slice(0, 5) ?? "09:00", close_time: h?.close_time?.slice(0, 5) ?? "21:00", is_closed: h?.is_closed ?? false };
  }));
  const [specials, setSpecials] = useState(hours.filter((h) => h.special_date).map((h) => ({ special_date: h.special_date!, is_closed: h.is_closed, open_time: h.open_time?.slice(0, 5) ?? "09:00", close_time: h.close_time?.slice(0, 5) ?? "21:00", note: h.note ?? "" })));
  const [pending, start] = useTransition(); const [uploading, setUploading] = useState(false); const toast = useToast(); const router = useRouter();
  const done = (r: { ok: boolean; error?: string }, msg: string) => { if (!r.ok) toast("error", r.error!); else { toast("success", msg); router.refresh(); } };
  const upload = async (f?: File) => {
    if (!f) return; const err = validateUpload(f, "image"); if (err) { toast("error", err); return; }
    setUploading(true); const sb = getBrowserClient(); const path = `${userId}/restaurant/${Date.now()}.${f.name.split(".").pop()}`;
    const { error } = await sb.storage.from("media").upload(path, f, { contentType: f.type });
    if (error) { setUploading(false); toast("error", "อัปโหลดไม่สำเร็จ"); return; }
    done(await updateRestaurantImage(r.id, sb.storage.from("media").getPublicUrl(path).data.publicUrl), "อัปเดตรูปร้านแล้ว"); setUploading(false);
  };
  return (
    <div className="space-y-4">
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">ข้อมูลร้าน {!canEditInfo && <span className="text-xs font-normal text-ink-muted">(เฉพาะเจ้าของร้านแก้ไขได้)</span>}</p>
        <label className={`relative flex h-36 items-center justify-center overflow-hidden rounded-2xl bg-brand-light ${canEditInfo ? "cursor-pointer" : ""}`}>
          <Image src={r.cover_url || FOOD_PLACEHOLDER} alt="" fill sizes="600px" className="object-contain p-2" />
          {canEditInfo && <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs shadow"><ImagePlus className="h-4 w-4" />{uploading ? "กำลังอัปโหลด..." : "เปลี่ยนรูปหน้าร้าน"}</span>}
          {canEditInfo && <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0])} />}
        </label>
        <fieldset disabled={!canEditInfo} className="space-y-3">
          <Field label="ชื่อร้าน"><Input value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></Field>
          <Field label="คำอธิบาย"><Textarea value={info.description} onChange={(e) => setInfo({ ...info, description: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="เบอร์โทรร้าน"><Input value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></Field>
            <Field label="เวลาเตรียมอาหารปกติ (นาที)"><Input type="number" min={1} max={240} value={info.default_prep_minutes} onChange={(e) => setInfo({ ...info, default_prep_minutes: e.target.value })} /></Field>
          </div>
          <Field label="ที่อยู่ร้าน" hint="การย้ายพิกัดร้านต้องติดต่อทีม IM เพื่อตรวจสอบใหม่"><Input value={info.address_line} onChange={(e) => setInfo({ ...info, address_line: e.target.value })} /></Field>
          <p className="text-xs text-ink-muted">บัญชีผู้ใช้: {email}</p>
          {canEditInfo && <Button block loading={pending} onClick={() => start(async () => done(await saveRestaurantSettings(r.id, info), "บันทึกข้อมูลร้านแล้ว"))}>บันทึกข้อมูลร้าน</Button>}
        </fieldset>
      </CardBody></Card>

      <Card><CardBody className="space-y-3">
        <p className="font-semibold">เวลาเปิด-ปิด</p>
        <fieldset disabled={!canEditHours} className="space-y-2">
          {weekly.map((h, i) => (
            <div key={h.day_of_week} className="flex items-center gap-2 text-sm">
              <span className="w-20">{DAYS[h.day_of_week]}</span>
              <label className="flex items-center gap-1"><input type="checkbox" className="accent-[#FF5A00]" checked={!h.is_closed} onChange={(e) => setWeekly(weekly.map((x, j) => (j === i ? { ...x, is_closed: !e.target.checked } : x)))} />เปิด</label>
              <Input type="time" className="h-9" disabled={h.is_closed} value={h.open_time} onChange={(e) => setWeekly(weekly.map((x, j) => (j === i ? { ...x, open_time: e.target.value } : x)))} />
              <span>–</span>
              <Input type="time" className="h-9" disabled={h.is_closed} value={h.close_time} onChange={(e) => setWeekly(weekly.map((x, j) => (j === i ? { ...x, close_time: e.target.value } : x)))} />
            </div>
          ))}
          <p className="pt-2 text-sm font-medium">วันหยุด / เวลาพิเศษ</p>
          {specials.map((s, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <Input type="date" className="h-9 w-40" value={s.special_date} onChange={(e) => setSpecials(specials.map((x, j) => (j === i ? { ...x, special_date: e.target.value } : x)))} />
              <label className="flex items-center gap-1"><input type="checkbox" className="accent-[#FF5A00]" checked={s.is_closed} onChange={(e) => setSpecials(specials.map((x, j) => (j === i ? { ...x, is_closed: e.target.checked } : x)))} />ปิดทั้งวัน</label>
              {!s.is_closed && <><Input type="time" className="h-9 w-28" value={s.open_time} onChange={(e) => setSpecials(specials.map((x, j) => (j === i ? { ...x, open_time: e.target.value } : x)))} />–
                <Input type="time" className="h-9 w-28" value={s.close_time} onChange={(e) => setSpecials(specials.map((x, j) => (j === i ? { ...x, close_time: e.target.value } : x)))} /></>}
              <button aria-label="ลบ" onClick={() => setSpecials(specials.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4 text-danger" /></button>
            </div>
          ))}
          <Button size="sm" variant="outline" onClick={() => setSpecials([...specials, { special_date: "", is_closed: true, open_time: "09:00", close_time: "21:00", note: "" }])}><Plus className="h-4 w-4" />เพิ่มวันพิเศษ</Button>
          <p className="text-xs text-ink-muted">ปิดชั่วคราวได้ทันทีด้วยปุ่ม “ปิดร้าน” ที่หน้าแดชบอร์ด</p>
          {canEditHours && <Button block loading={pending} onClick={() => start(async () => done(await saveHours(r.id, weekly, specials), "บันทึกเวลาเปิด-ปิดแล้ว"))}>บันทึกเวลาเปิด-ปิด</Button>}
        </fieldset>
      </CardBody></Card>
    </div>
  );
}
