"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import type { z } from "zod";
import { loginSchema } from "@/lib/validations/schemas";
import { loginAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function LoginForm({ next }: { next?: string }) {
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const onSubmit = handleSubmit((v) => start(async () => { const r = await loginAction(v, next); if (r?.error) setError(r.error); }));
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="อีเมล" error={errors.email?.message}>
        <div className="relative"><Mail className="absolute left-3 top-3 h-5 w-5 text-ink-soft" />
          <Input type="email" autoComplete="email" placeholder="you@example.com" className="pl-10" {...register("email")} /></div>
      </Field>
      <Field label="รหัสผ่าน" error={errors.password?.message}>
        <div className="relative"><Lock className="absolute left-3 top-3 h-5 w-5 text-ink-soft" />
          <Input type={show ? "text" : "password"} autoComplete="current-password" className="px-10" {...register("password")} />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"} className="absolute right-3 top-3 text-ink-soft">
            {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div>
      </Field>
      <div className="text-right"><Link href="/forgot-password" className="text-sm text-brand hover:underline">ลืมรหัสผ่าน?</Link></div>
      {error && <p role="alert" className="rounded-xl bg-danger-light p-3 text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg" block loading={pending}>เข้าสู่ระบบ</Button>
      <p className="pt-2 text-center text-sm text-ink-muted">ยังไม่มีบัญชี? <Link href="/register" className="font-medium text-brand">สมัครสมาชิก</Link></p>
    </form>
  );
}
