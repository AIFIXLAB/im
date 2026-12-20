import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions/session";
import { isConfigured } from "@/config/env";
import { Logo } from "@/components/common/logo";

export default async function Landing() {
  if (!isConfigured()) redirect("/demo");
  if (isConfigured()) {
    const ctx = await getSession().catch(() => null);
    if (ctx) redirect(`/${ctx.profile.active_role}`);
  }
  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-b from-brand to-brand-secondary text-white">
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center px-6 pt-16 text-center">
        <div className="rounded-full bg-white/10 p-3"><Logo size={120} /></div>
        <h1 className="mt-6 text-4xl font-bold">อิ่ม IM</h1>
        <p className="mt-2 text-lg text-white/90">สั่งอาหาร • ขายอาหาร • ส่งอาหาร<br />ครบในแอปเดียว</p>
        <p className="mt-3 rounded-full bg-white/15 px-4 py-1 text-sm">คนสั่งอิ่ม คนขายอิ่ม คนวิ่งส่งอิ่ม</p>
        <div className="mt-8 w-full space-y-3">
          <Link href="/login" className="block h-12 rounded-xl bg-white text-center font-semibold leading-[48px] text-brand shadow-lg hover:bg-brand-light">เข้าสู่ระบบ</Link>
          <Link href="/register" className="block h-12 rounded-xl border-2 border-white text-center font-semibold leading-[44px] hover:bg-white/10">สมัครสมาชิก</Link>
        </div>
        <ul className="mt-6 grid w-full grid-cols-3 gap-2 text-xs text-white/90">
          <li className="rounded-xl bg-white/10 p-2">ลูกค้า<br /><b>ไม่มีค่าบริการ</b></li>
          <li className="rounded-xl bg-white/10 p-2">ร้านค้า<br /><b>ไม่มี GP</b></li>
          <li className="rounded-xl bg-white/10 p-2">ไรเดอร์<br /><b>ไม่หักค่ารอบ</b></li>
        </ul>
        <div className="relative mt-auto flex w-full items-end justify-between pt-8">
          <Image src="/assets/illustrations/rider.webp" alt="" width={150} height={150} className="drop-shadow-xl" />
          <Image src="/assets/illustrations/shop.webp" alt="" width={170} height={136} className="drop-shadow-xl" />
        </div>
      </div>
    </main>
  );
}
