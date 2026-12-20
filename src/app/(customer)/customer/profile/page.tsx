import Link from "next/link";
import { ChevronRight, Heart, Lock, MapPin, MessageCircleQuestion, Star, Bell } from "lucide-react";
import { requireRole } from "@/lib/permissions/session";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { ProfileForm } from "@/features/customer/profile-form";
import { RoleSwitcher } from "@/components/navigation/role-switcher";
import { signOutAction } from "@/features/auth/actions";
export const metadata = { title: "บัญชีของฉัน" };
export default async function Profile() {
  const ctx = await requireRole("customer");
  const links = [
    { href: "/customer/addresses", label: "ที่อยู่จัดส่ง", icon: MapPin }, { href: "/customer/favorites", label: "รายการโปรด", icon: Heart },
    { href: "/customer/reviews", label: "รีวิว", icon: Star }, { href: "/customer/notifications", label: "การแจ้งเตือน", icon: Bell },
    { href: "/customer/support", label: "ช่วยเหลือ / แจ้งปัญหา", icon: MessageCircleQuestion }, { href: "/reset-password", label: "เปลี่ยนรหัสผ่าน", icon: Lock },
  ];
  return (
    <div className="space-y-3 p-4">
      <PageHeader title="บัญชีของฉัน" action={<RoleSwitcher current="customer" roles={ctx.roles} isAdmin={ctx.isAdmin} name={ctx.profile.full_name} />} />
      <Card><CardBody><ProfileForm userId={ctx.userId} name={ctx.profile.full_name} phone={ctx.profile.phone} email={ctx.email} avatar={ctx.profile.avatar_url} /></CardBody></Card>
      <Card className="divide-y divide-line">
        {links.map((l) => <Link key={l.href} href={l.href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface"><l.icon className="h-5 w-5 text-brand" /><span className="flex-1">{l.label}</span><ChevronRight className="h-4 w-4 text-ink-soft" /></Link>)}
      </Card>
      <form action={signOutAction}><button className="h-11 w-full rounded-xl border border-danger/30 bg-white text-danger">ออกจากระบบ</button></form>
    </div>
  );
}
