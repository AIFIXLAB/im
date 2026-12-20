import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/permissions/session";
import { PageHeader } from "@/components/common/page-header";
import { DataTable } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { RpcButton } from "@/components/common/rpc-button";
import { GrantAdminForm } from "@/features/admin/grant-admin-form";
import { dateOnly } from "@/lib/utils/format";
export const metadata = { title: "ทีมแอดมิน" };
export default async function AdminStaff() {
  const ctx = await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase.from("admin_users").select("*, profiles(full_name,email)").order("created_at");
  const me = data?.find((a) => a.user_id === ctx.userId);
  const canManage = me && ["owner", "manager"].includes(me.admin_level);
  type Row = NonNullable<typeof data>[number];
  return (
    <div className="space-y-4">
      <PageHeader title="ทีมแอดมิน" subtitle="สิทธิ์แอดมินกำหนดได้จากระบบนี้เท่านั้น — สมัครผ่านหน้า Register ไม่ได้" />
      {canManage ? <GrantAdminForm /> : <p className="rounded-xl bg-surface p-3 text-sm text-ink-muted">เฉพาะระดับ owner/manager ที่เพิ่มหรือยกเลิกแอดมินได้</p>}
      <DataTable<Row> rows={data ?? []} rowKey={(r) => r.id} columns={[
        { key: "n", header: "ชื่อ", cell: (r) => <><b>{(r.profiles as { full_name: string }).full_name}</b><span className="block text-xs text-ink-muted">{(r.profiles as { email: string }).email}</span></> },
        { key: "l", header: "ระดับ", cell: (r) => <Badge tone="blue">{r.admin_level}</Badge> },
        { key: "s", header: "สถานะ", cell: (r) => <Badge tone={r.is_active ? "green" : "gray"}>{r.is_active ? "ใช้งาน" : "ยกเลิกแล้ว"}</Badge> },
        { key: "d", header: "ตั้งแต่", cell: (r) => dateOnly(r.created_at) },
        { key: "a", header: "", cell: (r) => canManage && r.is_active && r.admin_level !== "owner" && r.user_id !== ctx.userId
          ? <RpcButton size="sm" variant="ghost" fn="admin_revoke_admin" args={{ p_user: r.user_id }} promptArg="p_reason" revalidate="/admin/staff">ยกเลิกสิทธิ์</RpcButton> : null },
      ]} />
    </div>
  );
}
