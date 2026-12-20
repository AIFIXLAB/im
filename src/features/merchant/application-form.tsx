"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Crosshair } from "lucide-react";
import type { z } from "zod";
import { merchantApplicationSchema } from "@/lib/validations/schemas";
import { submitMerchantApplication } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";

type V = z.input<typeof merchantApplicationSchema>;
export function MerchantApplicationForm({ existing, categories, zone, defaults }: {
  existing: { name: string; owner_name: string | null; phone: string | null; email: string | null; address_line: string | null; description: string | null; lat: number | null; lng: number | null; category_ids: string[]; verification_note: string | null } | null;
  categories: { id: string; name_th: string }[]; zone: { center_lat: number; center_lng: number; name: string } | null; defaults: { email: string; phone: string; owner: string };
}) {
  const [pending, start] = useTransition(); const [locating, setLocating] = useState(false);
  const toast = useToast(); const router = useRouter();
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<V>({
    resolver: zodResolver(merchantApplicationSchema),
    defaultValues: {
      name: existing?.name ?? "", owner_name: existing?.owner_name ?? defaults.owner, phone: existing?.phone ?? defaults.phone, email: existing?.email ?? defaults.email,
      address_line: existing?.address_line ?? "", description: existing?.description ?? "", lat: existing?.lat ?? zone?.center_lat ?? 13.712, lng: existing?.lng ?? zone?.center_lng ?? 100.406,
      category_ids: existing?.category_ids ?? [],
    },
  });
  const cats = watch("category_ids") ?? [];
  const locate = () => {
    setLocating(true);
    navigator.geolocation?.getCurrentPosition((p) => { setValue("lat", +p.coords.latitude.toFixed(6)); setValue("lng", +p.coords.longitude.toFixed(6)); setLocating(false); },
      () => { setLocating(false); toast("error", "ไม่สามารถระบุตำแหน่งได้"); });
  };
  const onSubmit = handleSubmit((v) => start(async () => {
    const r = await submitMerchantApplication(v);
    if (!r.ok) { toast("error", r.error); return; }
    toast("success", "บันทึกข้อมูลร้านแล้ว ขั้นต่อไป: อัปโหลดเอกสาร");
    router.push("/merchant/verification"); router.refresh();
  }));
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {existing?.verification_note && <p className="rounded-xl bg-warn-light p-3 text-sm">หมายเหตุจากทีมงาน: {existing.verification_note}</p>}
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">ข้อมูลร้าน</p>
        <Field label="ชื่อร้าน" error={errors.name?.message} required><Input {...register("name")} /></Field>
        <Field label="คำอธิบายร้าน"><Textarea {...register("description")} placeholder="เช่น อาหารตามสั่งรสมือแม่" /></Field>
        <div>
          <p className="mb-1.5 text-sm font-medium">ประเภทร้าน <span className="text-danger">*</span></p>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => { const on = cats.includes(c.id); return (
              <button type="button" key={c.id} onClick={() => setValue("category_ids", on ? cats.filter((x) => x !== c.id) : [...cats, c.id], { shouldValidate: true })}
                className={cn("rounded-full border px-3 py-1.5 text-sm", on ? "border-brand bg-brand text-white" : "border-line bg-white")}>{c.name_th}</button>); })}
          </div>
          {errors.category_ids && <p className="mt-1 text-xs text-danger">{errors.category_ids.message}</p>}
        </div>
      </CardBody></Card>
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">เจ้าของและการติดต่อ</p>
        <Field label="ชื่อเจ้าของ" error={errors.owner_name?.message} required><Input {...register("owner_name")} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="เบอร์โทรศัพท์" error={errors.phone?.message} required><Input inputMode="numeric" {...register("phone")} /></Field>
          <Field label="อีเมล" error={errors.email?.message} required><Input type="email" {...register("email")} /></Field>
        </div>
      </CardBody></Card>
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">ที่ตั้งร้าน</p>
        {zone && <p className="text-xs text-ink-muted">พื้นที่ให้บริการตอนนี้: {zone.name}</p>}
        <Field label="ที่อยู่ร้าน" error={errors.address_line?.message} required><Input {...register("address_line")} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="ละติจูด"><Input type="number" step="0.000001" {...register("lat")} /></Field>
          <Field label="ลองจิจูด"><Input type="number" step="0.000001" {...register("lng")} /></Field>
        </div>
        <Button type="button" variant="secondary" size="sm" loading={locating} onClick={locate}><Crosshair className="h-4 w-4" />ใช้ตำแหน่งปัจจุบัน (ยืนอยู่ที่ร้าน)</Button>
        <p className="text-xs text-ink-muted">ทีมงานจะตรวจสอบร้านและที่ตั้งจริง ภายใน 15 วันหลังได้รับเอกสารครบ</p>
      </CardBody></Card>
      <Button type="submit" size="lg" block loading={pending}>บันทึกและไปขั้นตอนเอกสาร</Button>
    </form>
  );
}
