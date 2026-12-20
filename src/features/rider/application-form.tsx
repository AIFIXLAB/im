"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { riderApplicationSchema } from "@/lib/validations/schemas";
import { submitRiderApplication } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

const BANKS = ["กสิกรไทย", "ไทยพาณิชย์", "กรุงเทพ", "กรุงไทย", "กรุงศรีอยุธยา", "ทหารไทยธนชาต", "ออมสิน", "ธ.ก.ส.", "อื่น ๆ"];
type V = z.input<typeof riderApplicationSchema>;
export function RiderApplicationForm({ defaults }: { defaults: Partial<V> }) {
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<V>({ resolver: zodResolver(riderApplicationSchema), defaultValues: { vehicle: "motorcycle", ...defaults } });
  const vehicle = watch("vehicle");
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => start(async () => {
      const r = await submitRiderApplication(v); if (!r.ok) { toast("error", r.error); return; }
      toast("success", "บันทึกข้อมูลแล้ว ขั้นต่อไป: อัปโหลดเอกสาร"); router.push("/rider/verification"); router.refresh(); }))}>
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">ข้อมูลส่วนตัว</p>
        <Field label="ชื่อ-นามสกุล" error={errors.full_name?.message} required><Input {...register("full_name")} /></Field>
        <Field label="เบอร์โทรศัพท์" error={errors.phone?.message} required><Input inputMode="numeric" {...register("phone")} /></Field>
        <Field label="ที่อยู่" error={errors.address_line?.message} required><Input {...register("address_line")} /></Field>
      </CardBody></Card>
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">พาหนะ</p>
        <Field label="ประเภทพาหนะ"><Select {...register("vehicle")}><option value="motorcycle">มอเตอร์ไซค์</option><option value="bicycle">จักรยาน</option><option value="car">รถยนต์</option><option value="walk">เดิน</option></Select></Field>
        {(vehicle === "motorcycle" || vehicle === "car") && <Field label="ทะเบียนรถ" error={errors.license_plate?.message} required><Input {...register("license_plate")} placeholder="1กข 1234 กรุงเทพฯ" /></Field>}
      </CardBody></Card>
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">บัญชีรับเงิน</p>
        <Field label="ธนาคาร" error={errors.payout_bank?.message} required><Select {...register("payout_bank")}><option value="">เลือกธนาคาร</option>{BANKS.map((b) => <option key={b}>{b}</option>)}</Select></Field>
        <Field label="ชื่อบัญชี" error={errors.payout_account_name?.message} required><Input {...register("payout_account_name")} /></Field>
        <Field label="เลขบัญชี" error={errors.payout_account_no?.message} hint="ระบบเก็บเฉพาะเลข 4 หลักท้ายในโปรไฟล์ เลขเต็มตรวจจากหน้าสมุดบัญชีที่อัปโหลด" required><Input inputMode="numeric" autoComplete="off" {...register("payout_account_no")} /></Field>
      </CardBody></Card>
      <p className="rounded-xl bg-success-light p-3 text-sm text-success">ไรเดอร์ใช้ IM ฟรีตลอด: ไม่มีค่าสมัคร ไม่มีค่ารายเดือน ไม่หักค่ารอบ ไม่บังคับซื้อกล่องหรือเสื้อ</p>
      <Button type="submit" size="lg" block loading={pending}>บันทึกและไปขั้นตอนเอกสาร</Button>
    </form>
  );
}
