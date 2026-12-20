import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { ROLE_LABEL } from "@/config/brand";
export default async function Forbidden({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  const canApply = role === "merchant" || role === "rider";
  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 text-center">
      <div>
        <ShieldAlert className="mx-auto h-12 w-12 text-danger" />
        <h1 className="mt-3 text-xl font-bold">ไม่มีสิทธิ์เข้าถึงหน้านี้</h1>
        <p className="mt-1 text-sm text-ink-muted">{role ? `บัญชีของคุณยังไม่มีบทบาท${ROLE_LABEL[role] ?? role}` : "บัญชีของคุณไม่มีสิทธิ์สำหรับส่วนนี้"}</p>
        {canApply && <Link href={`/${role}/onboarding`} className="mt-5 inline-block rounded-xl bg-brand px-5 py-3 font-medium text-white">สมัครเป็น{ROLE_LABEL[role!]}</Link>}
        <Link href="/customer" className="mt-3 block text-sm text-brand">กลับหน้าหลัก</Link>
      </div>
    </main>
  );
}
