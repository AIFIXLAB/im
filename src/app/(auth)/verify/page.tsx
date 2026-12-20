import Link from "next/link";
import { MailCheck } from "lucide-react";
import { ResendButton } from "@/features/auth/simple-forms";
export const metadata = { title: "ยืนยันอีเมล" };
export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email = "" } = await searchParams;
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-brand-light text-brand"><MailCheck className="h-8 w-8" /></div>
      <h1 className="text-2xl font-bold">ยืนยันอีเมลของคุณ</h1>
      <p className="mt-2 text-sm text-ink-muted">เราส่งลิงก์ยืนยันไปที่ <b className="text-ink">{email || "อีเมลของคุณ"}</b> กดลิงก์ในอีเมลเพื่อเริ่มใช้งาน</p>
      {email && <div className="mt-6"><ResendButton email={email} /></div>}
      <Link href="/login" className="mt-6 block text-sm text-brand">ไปหน้าเข้าสู่ระบบ</Link>
    </div>
  );
}
