import Link from "next/link";
import { ChevronRight, FileText, Lock, MessageCircleQuestion, Bell, ShieldCheck } from "lucide-react";
import { getRider } from "@/features/rider/context";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { ProfileForm } from "@/features/customer/profile-form";
import { RoleSwitcher } from "@/components/navigation/role-switcher";
import { signOutAction } from "@/features/auth/actions";
export const metadata = { title: "โปรไฟล์ไรเดอร์" };
const VEH: Record<string, string> = { motorcycle: "มอเตอร์ไซค์", bicycle: "จักรยาน", car: "รถยนต์", walk: "เดิน" };
export default async function Profile() {
  const { ctx, rider } = await getRider({ allowUnapproved: true });
  return (
    <div className="space-y-3 p-4">
      <PageHeader title="โปรไฟล์" action={<RoleSwitcher current="rider" roles={ctx.roles} isAdmin={ctx.isAdmin} name={ctx.profile.full_name} />} />
      <Card><CardBody><ProfileForm userId={ctx.userId} name={ctx.profile.full_name} phone={ctx.profile.phone} email={ctx.email} avatar={ctx.profile.avatar_url} /></CardBody></Card>
      <Card><CardBody className="grid grid-cols-2 gap-2 text-sm">
        <span className="text-ink-muted">พาหนะ</span><span>{VEH[rider.vehicle]}</span><span className="text-ink-muted">ทะเบียน</span><span>{rider.license_plate ?? "-"}</span>
        <span className="text-ink-muted">บัญชีรับเงิน</span><span>{rider.payout_bank} ••••{rider.payout_account_last4}</span>
      </CardBody></Card>
      <Card className="divide-y divide-line">{[
        { href: "/rider/onboarding", label: "แก้ไขข้อมูลไรเดอร์", icon: ShieldCheck }, { href: "/rider/documents", label: "เอกสาร", icon: FileText },
        { href: "/rider/notifications", label: "การแจ้งเตือน", icon: Bell }, { href: "/rider/support", label: "แจ้งปัญหา / ติดต่อทีมงาน", icon: MessageCircleQuestion },
        { href: "/reset-password", label: "เปลี่ยนรหัสผ่าน", icon: Lock }].map((l) => (
        <Link key={l.href} href={l.href} className="flex items-center gap-3 px-4 py-3.5"><l.icon className="h-5 w-5 text-brand" /><span className="flex-1">{l.label}</span><ChevronRight className="h-4 w-4 text-ink-soft" /></Link>))}</Card>
      <form action={signOutAction}><button className="h-11 w-full rounded-xl border border-danger/30 bg-white text-danger">ออกจากระบบ</button></form>
    </div>
  );
}
