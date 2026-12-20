import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/login-form";
export const metadata: Metadata = { title: "เข้าสู่ระบบ" };
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="mb-1 text-center text-2xl font-bold">เข้าสู่ระบบ IM</h1>
      <p className="mb-6 text-center text-sm text-ink-muted">บัญชีเดียว ใช้ได้ทั้งลูกค้า ร้านค้า และไรเดอร์</p>
      {sp.error === "link" && <p className="mb-4 rounded-xl bg-danger-light p-3 text-sm text-danger">ลิงก์หมดอายุหรือไม่ถูกต้อง กรุณาลองใหม่</p>}
      <LoginForm next={sp.next} />
    </>
  );
}
