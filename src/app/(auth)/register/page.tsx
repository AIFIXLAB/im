import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/register-form";
export const metadata: Metadata = { title: "สมัครสมาชิก" };
export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-1 text-center text-2xl font-bold">สมัครสมาชิก</h1>
      <p className="mb-6 text-center text-sm text-ink-muted">เลือกประเภทการใช้งาน (เลือกได้มากกว่า 1 ประเภท)</p>
      <RegisterForm />
    </>
  );
}
