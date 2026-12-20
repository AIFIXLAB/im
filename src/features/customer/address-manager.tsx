"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Briefcase, Crosshair, Home, MapPin, Pencil, Trash2 } from "lucide-react";
import type { z } from "zod";
import { addressSchema } from "@/lib/validations/schemas";
import { deleteAddress, saveAddress } from "./actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/dialogs/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { useToast } from "@/components/ui/toast";

type Addr = z.input<typeof addressSchema> & { id: string };
const ICON = { home: Home, work: Briefcase, other: MapPin };
const LABEL = { home: "บ้าน", work: "ที่ทำงาน", other: "อื่น ๆ" };

export function AddressManager({ addresses, openNew, fallback, contact }: { addresses: Addr[]; openNew: boolean; fallback: { lat: number; lng: number }; contact: { name: string; phone: string } }) {
  const [editing, setEditing] = useState<Partial<Addr> | null>(openNew ? {} : null);
  const [pending, start] = useTransition();
  const toast = useToast(); const router = useRouter();
  return (
    <>
      <div className="space-y-2">
        {!addresses.length && <EmptyState icon={<MapPin className="h-7 w-7" />} title="ยังไม่มีที่อยู่" description="เพิ่มที่อยู่บ้าน ที่ทำงาน หรือที่อื่น ๆ" />}
        {addresses.map((a) => { const Icon = ICON[a.label as keyof typeof ICON] ?? MapPin; return (
          <div key={a.id} className="flex gap-3 rounded-2xl bg-white p-3 shadow-card">
            <Icon className="mt-0.5 h-5 w-5 text-brand" />
            <div className="flex-1 text-sm"><p className="font-semibold">{a.label_name || LABEL[a.label as keyof typeof LABEL]} {a.is_default && <Badge tone="orange">ค่าเริ่มต้น</Badge>}</p>
              <p>{a.address_line}</p>{a.details && <p className="text-ink-muted">{a.details}</p>}</div>
            <button aria-label="แก้ไข" onClick={() => setEditing(a)} className="text-ink-soft hover:text-brand"><Pencil className="h-5 w-5" /></button>
            <button aria-label="ลบ" disabled={pending} onClick={() => confirm("ลบที่อยู่นี้?") && start(async () => { const r = await deleteAddress(a.id); r.ok ? router.refresh() : toast("error", r.error); })} className="text-ink-soft hover:text-danger"><Trash2 className="h-5 w-5" /></button>
          </div>); })}
      </div>
      <Button block className="mt-4" onClick={() => setEditing({})}>+ เพิ่มที่อยู่ใหม่</Button>
      {editing && <AddressForm initial={editing} fallback={fallback} contact={contact} first={!addresses.length} onDone={() => { setEditing(null); router.refresh(); }} onClose={() => setEditing(null)} />}
    </>
  );
}

function AddressForm({ initial, fallback, contact, first, onDone, onClose }: { initial: Partial<Addr>; fallback: { lat: number; lng: number }; contact: { name: string; phone: string }; first: boolean; onDone: () => void; onClose: () => void }) {
  const [pending, start] = useTransition(); const [locating, setLocating] = useState(false); const toast = useToast();
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<z.input<typeof addressSchema>>({
    resolver: zodResolver(addressSchema),
    defaultValues: { label: "home", lat: fallback.lat, lng: fallback.lng, contact_name: contact.name, contact_phone: contact.phone, is_default: first, ...initial },
  });
  const locate = () => {
    if (!navigator.geolocation) { toast("error", "อุปกรณ์ไม่รองรับการระบุตำแหน่ง"); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition((p) => { setValue("lat", +p.coords.latitude.toFixed(6)); setValue("lng", +p.coords.longitude.toFixed(6)); setLocating(false); toast("success", "ใช้ตำแหน่งปัจจุบันแล้ว"); },
      () => { setLocating(false); toast("error", "ไม่สามารถระบุตำแหน่งได้ กรุณาอนุญาตการเข้าถึงตำแหน่ง"); }, { enableHighAccuracy: true, timeout: 10000 });
  };
  const onSubmit = handleSubmit((v) => start(async () => { const r = await saveAddress(v); r.ok ? (toast("success", "บันทึกที่อยู่แล้ว"), onDone()) : toast("error", r.error); }));
  return (
    <Dialog open onClose={onClose} title={initial.id ? "แก้ไขที่อยู่" : "เพิ่มที่อยู่"}>
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        <div className="grid grid-cols-2 gap-2">
          <Field label="ประเภท"><Select {...register("label")}><option value="home">บ้าน</option><option value="work">ที่ทำงาน</option><option value="other">อื่น ๆ</option></Select></Field>
          <Field label="ชื่อเรียก (ถ้ามี)"><Input placeholder="เช่น คอนโด" {...register("label_name")} /></Field>
        </div>
        <Field label="ที่อยู่" error={errors.address_line?.message} required><Input placeholder="บ้านเลขที่ ซอย ถนน แขวง" {...register("address_line")} /></Field>
        <Field label="รายละเอียดเพิ่มเติม"><Input placeholder="อาคาร ชั้น จุดสังเกต" {...register("details")} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="ชื่อผู้รับ"><Input {...register("contact_name")} /></Field>
          <Field label="เบอร์ผู้รับ" error={errors.contact_phone?.message}><Input inputMode="numeric" {...register("contact_phone")} /></Field>
        </div>
        <div className="rounded-xl bg-surface p-3">
          <div className="mb-2 flex items-center justify-between"><p className="text-sm font-medium">พิกัด</p>
            <Button type="button" size="sm" variant="secondary" loading={locating} onClick={locate}><Crosshair className="h-4 w-4" />ใช้ตำแหน่งปัจจุบัน</Button></div>
          <div className="grid grid-cols-2 gap-2">
            <Input aria-label="ละติจูด" step="0.000001" type="number" {...register("lat")} /><Input aria-label="ลองจิจูด" step="0.000001" type="number" {...register("lng")} />
          </div>
          <p className="mt-1 text-xs text-ink-muted">ตำแหน่ง {Number(watch("lat")).toFixed(5)}, {Number(watch("lng")).toFixed(5)} — ใช้คำนวณระยะทางและค่าส่ง</p>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#FF5A00]" {...register("is_default")} />ตั้งเป็นที่อยู่เริ่มต้น</label>
        <Button type="submit" block loading={pending}>บันทึก</Button>
      </form>
    </Dialog>
  );
}
