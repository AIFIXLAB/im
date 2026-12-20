import Link from "next/link";
import { Logo } from "@/components/common/logo";
export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 text-center">
      <div><Logo size={64} /><h1 className="mt-4 text-xl font-bold">ไม่พบหน้าที่ต้องการ</h1>
        <Link href="/" className="mt-4 inline-block rounded-xl bg-brand px-5 py-3 text-white">กลับหน้าแรก</Link></div>
    </main>
  );
}
