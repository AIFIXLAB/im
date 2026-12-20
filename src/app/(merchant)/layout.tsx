import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/common/logo";
import { TestModeBar } from "@/components/common/test-mode-bar";
import { MerchantBottomNav, MerchantSideNav } from "@/components/navigation/merchant-nav";
import { RoleSwitcher } from "@/components/navigation/role-switcher";
import { NotificationBell } from "@/components/navigation/notification-bell";

export default async function MerchantLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getSession();
  if (!ctx) redirect("/login?next=/merchant");
  const supabase = await createClient();
  const [{ count: newOrders }, { count: unread }] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "PENDING_RESTAURANT"),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null).eq("audience", "merchant"),
  ]);
  return (
    <div className="min-h-screen bg-surface">
      <TestModeBar />
      <div className="flex">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-white p-4 md:flex">
          <Link href="/merchant" className="mb-6 flex items-center gap-2"><Logo size={36} /><span className="font-bold text-brand">ร้านค้า</span></Link>
          <MerchantSideNav newOrders={newOrders ?? 0} />
        </aside>
        <div className="min-w-0 flex-1 pb-24 md:pb-8">
          <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-white/90 px-4 py-2.5 backdrop-blur">
            <Link href="/merchant" className="flex items-center gap-2 md:hidden"><Logo size={32} /><span className="font-bold text-brand">ร้านค้า</span></Link>
            <div className="flex-1" />
            <NotificationBell userId={ctx.userId} initial={unread ?? 0} href="/merchant/notifications" />
            <RoleSwitcher current="merchant" roles={ctx.roles} isAdmin={ctx.isAdmin} name={ctx.profile.full_name} />
          </header>
          <main className="mx-auto max-w-5xl p-4">{children}</main>
        </div>
      </div>
      <MerchantBottomNav newOrders={newOrders ?? 0} />
    </div>
  );
}
