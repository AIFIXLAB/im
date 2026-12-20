import Link from "next/link";
import { ForgotForm } from "@/features/auth/simple-forms";
export const metadata = { title: "ลืมรหัสผ่าน" };
export default function Page() {
  return (<>
    <h1 className="mb-1 text-center text-2xl font-bold">ลืมรหัสผ่าน</h1>
    <p className="mb-6 text-center text-sm text-ink-muted">กรอกอีเมล แล้วเราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้</p>
    <ForgotForm />
    <Link href="/login" className="mt-6 block text-center text-sm text-brand">กลับไปหน้าเข้าสู่ระบบ</Link>
  </>);
}
