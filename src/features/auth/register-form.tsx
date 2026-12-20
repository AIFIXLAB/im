"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bike, Check, Store, UtensilsCrossed } from "lucide-react";
import type { z } from "zod";
import { registerSchema } from "@/lib/validations/schemas";
import { registerAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";

type Values = z.input<typeof registerSchema>;
const ROLE_CARDS = [
  { key: "customer", title: "ลูกค้า", desc: "สั่งอาหารและจัดส่งถึงบ้าน (ใช้ฟรี)", icon: UtensilsCrossed, color: "bg-info" },
  { key: "merchant", title: "ร้านค้า", desc: "เปิดร้านขายอาหารบน IM · ไม่มี GP · ทดลองฟรี 30 วัน", icon: Store, color: "bg-brand" },
  { key: "rider", title: "ไรเดอร์", desc: "รับงานจัดส่งอาหาร · ใช้ฟรี ไม่หักค่ารอบ", icon: Bike, color: "bg-success" },
] as const;

export function RegisterForm() {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(registerSchema), defaultValues: { roles: [] },
  });
  const roles = watch("roles") ?? [];
  const toggle = (r: "merchant" | "rider") => setValue("roles", roles.includes(r) ? roles.filter((x) => x !== r) : [...roles, r]);
  const onSubmit = handleSubmit((v) => start(async () => { const res = await registerAction(v); if (res?.error) setError(res.error); }));

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-2.5">
        {ROLE_CARDS.map((c) => {
          const checked = c.key === "customer" || roles.includes(c.key);
          return (
            <button type="button" key={c.key} disabled={c.key === "customer"} onClick={() => c.key !== "customer" && toggle(c.key)}
              aria-pressed={checked}
              className={cn("flex w-full items-center gap-3 rounded-2xl border bg-white p-3.5 text-left transition", checked ? "border-brand ring-2 ring-brand/15" : "border-line hover:border-brand/40")}>
              <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white", c.color)}><c.icon className="h-6 w-6" /></span>
              <span className="flex-1"><span className="block font-semibold">{c.title}</span><span className="block text-xs text-ink-muted">{c.desc}</span></span>
              <span className={cn("grid h-6 w-6 place-items-center rounded-md border-2", checked ? "border-brand bg-brand text-white" : "border-line")}>{checked && <Check className="h-4 w-4" />}</span>
            </button>
          );
        })}
        <p className="text-xs text-ink-muted">ทุกบัญชีเป็นลูกค้าโดยอัตโนมัติ ร้านค้าและไรเดอร์ต้องส่งเอกสารและรอทีมงานตรวจสอบ</p>
      </div>
      <Field label="ชื่อ-นามสกุล" error={errors.full_name?.message} required><Input autoComplete="name" {...register("full_name")} /></Field>
      <Field label="อีเมล" error={errors.email?.message} required><Input type="email" autoComplete="email" {...register("email")} /></Field>
      <Field label="เบอร์โทรศัพท์" error={errors.phone?.message} required><Input type="tel" inputMode="numeric" autoComplete="tel" placeholder="0812345678" {...register("phone")} /></Field>
      <Field label="รหัสผ่าน" error={errors.password?.message} hint="อย่างน้อย 8 ตัว มีตัวอักษรและตัวเลข" required><Input type="password" autoComplete="new-password" {...register("password")} /></Field>
      <Field label="ยืนยันรหัสผ่าน" error={errors.confirm?.message} required><Input type="password" autoComplete="new-password" {...register("confirm")} /></Field>
      <label className="flex items-start gap-2 text-sm text-ink-muted">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#FF5A00]" {...register("accept")} />
        <span>ฉันยอมรับ <Link href="/terms" className="text-brand underline">ข้อกำหนดการใช้งาน</Link> และ <Link href="/privacy" className="text-brand underline">นโยบายความเป็นส่วนตัว (PDPA)</Link></span>
      </label>
      {errors.accept && <p className="text-xs text-danger">{errors.accept.message}</p>}
      {error && <p role="alert" className="rounded-xl bg-danger-light p-3 text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg" block loading={pending}>ถัดไป</Button>
      <p className="text-center text-sm text-ink-muted">มีบัญชีแล้ว? <Link href="/login" className="font-medium text-brand">เข้าสู่ระบบ</Link></p>
    </form>
  );
}
