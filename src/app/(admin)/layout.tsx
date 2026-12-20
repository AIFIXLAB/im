import Link from "next/link";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/common/logo";
import { AdminNav } from "@/components/navigation/admin-nav";
import { RoleSwitcher } from "@/components/navigation/role-switcher";
import { TestModeBar } from "@/components/common/test-mode-bar";

export const metadata = { title: { default: "Admin", template: "%s | IM Admin" } };

/** Desktop-first control centre; collapses to a top menu on tablets. Admin is verified in the DB (admin_users). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireRole("admin");
  const supabase = await createClient();
  const [r, rd, t, p] = await Promise.all([
    supabase.from("restaurants").select("id", { count: "exact", head: true }).in("verification_status", ["pending"]).not("submitted_at", "is", null),
    supabase.from("riders").select("user_id", { count: "exact", head: true }).eq("verification_status", "pending"),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("promotions").select("id", { count: "exact", head: true }).eq("approval_status", "pending"),
  ]);
  const pending = { restaurants: r.count ?? 0, riders: rd.count ?? 0, tickets: t.count ?? 0, promos: p.count ?? 0 };
  return (
    <div className="min-h-screen bg-surface">
      <TestModeBar />
      <div className="flex">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto bg-[#1F2329] p-4 lg:flex">
          <Link href="/admin/overview" className="mb-6 flex items-center gap-2 text-white"><Logo size={38} /><span className="text-lg font-bold">Admin</span></Link>
          <AdminNav pending={pending} />
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/90 px-6 py-3 backdrop-blur">
            <details className="relative lg:hidden">
              <summary className="cursor-pointer list-none rounded-lg bg-[#1F2329] px-3 py-2 text-sm text-white">เมนู</summary>
              <div className="absolute left-0 z-50 mt-2 w-64 rounded-2xl bg-[#1F2329] p-3 shadow-xl"><AdminNav pending={pending} /></div>
            </details>
            <span className="font-semibold text-ink">ศูนย์ควบคุม IM</span>
            <span className="flex-1" />
            <RoleSwitcher current="admin" roles={ctx.roles} isAdmin name={ctx.profile.full_name} />
          </header>
          <main className="mx-auto max-w-[1400px] p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
