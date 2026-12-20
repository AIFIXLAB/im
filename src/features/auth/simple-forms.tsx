"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { forgotPasswordAction, resendVerificationAction, updatePasswordAction, type FormState } from "./actions";

function Result({ s }: { s: FormState }) {
  if (!s) return null;
  if (s.error) return <p role="alert" className="rounded-xl bg-danger-light p-3 text-sm text-danger">{s.error}</p>;
  return <p className="rounded-xl bg-success-light p-3 text-sm text-success">{s.ok}</p>;
}

export function ForgotForm() {
  const [email, setEmail] = useState(""); const [s, setS] = useState<FormState>(); const [p, start] = useTransition();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => setS(await forgotPasswordAction({ email }))); }}>
      <Field label="อีเมลที่ใช้สมัคร"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Result s={s} />
      <Button type="submit" block size="lg" loading={p}>ส่งลิงก์ตั้งรหัสผ่านใหม่</Button>
    </form>
  );
}

export function ResetForm() {
  const [v, setV] = useState({ password: "", confirm: "" }); const [s, setS] = useState<FormState>(); const [p, start] = useTransition();
  const router = useRouter();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updatePasswordAction(v); setS(r); if (r?.ok) setTimeout(() => router.push("/customer"), 1200); }); }}>
      <Field label="รหัสผ่านใหม่" hint="อย่างน้อย 8 ตัว มีตัวอักษรและตัวเลข"><Input type="password" autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} /></Field>
      <Field label="ยืนยันรหัสผ่านใหม่"><Input type="password" autoComplete="new-password" value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} /></Field>
      <Result s={s} />
      <Button type="submit" block size="lg" loading={p}>บันทึกรหัสผ่าน</Button>
    </form>
  );
}

export function ResendButton({ email }: { email: string }) {
  const [s, setS] = useState<FormState>(); const [p, start] = useTransition();
  return (
    <div className="space-y-3">
      <Result s={s} />
      <Button variant="outline" block loading={p} onClick={() => start(async () => setS(await resendVerificationAction(email)))}>ส่งอีเมลยืนยันอีกครั้ง</Button>
    </div>
  );
}
