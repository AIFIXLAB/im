import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable, SearchBar } from "@/components/tables/data-table";
import { Pagination } from "@/components/tables/pagination";
import { dateTime } from "@/lib/utils/format";
export const metadata = { title: "Audit Log" };
const PAGE = 50;
export default async function AuditLogs({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams; const page = Math.max(1, Number(sp.page ?? 1));
  const supabase = await createClient();
  let q = supabase.from("audit_logs").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.q) q = q.ilike("action", `%${sp.q.replace(/[%,()]/g, "")}%`);
  const [{ data, count }, { data: people }] = await Promise.all([q, supabase.from("admin_users").select("user_id, profiles(full_name,email)")]);
  const who = (id: string | null) => { const p = people?.find((x) => x.user_id === id)?.profiles as unknown as { full_name: string; email: string } | undefined; return p ? p.full_name || p.email : id?.slice(0, 8) ?? "ระบบ"; };
  type Row = NonNullable<typeof data>[number];
  return (
    <div>
      <PageHeader title="Audit Log" subtitle="บันทึกทุกการกระทำของแอดมิน: ใคร ทำอะไร กับอะไร เมื่อไหร่ และเพราะอะไร (แก้ไข/ลบไม่ได้)" />
      <SearchBar action="/admin/audit-logs" q={sp.q} placeholder="กรองตาม action เช่น restaurant, setting, rider" />
      <DataTable<Row> rows={data ?? []} rowKey={(r) => r.id} columns={[
        { key: "t", header: "เวลา", cell: (r) => dateTime(r.created_at) }, { key: "w", header: "ผู้ทำ", cell: (r) => who(r.actor_id) },
        { key: "a", header: "การกระทำ", cell: (r) => <code className="text-xs">{r.action}</code> }, { key: "e", header: "รายการ", cell: (r) => <span className="text-xs">{r.entity_type} {r.entity_id?.slice(0, 12)}</span> },
        { key: "r", header: "เหตุผล", cell: (r) => r.reason ?? "-" },
        { key: "c", header: "ก่อน → หลัง", cell: (r) => <span className="block max-w-xs truncate font-mono text-[11px] text-ink-muted" title={`${JSON.stringify(r.before_data)} → ${JSON.stringify(r.after_data)}`}>{JSON.stringify(r.before_data)} → {JSON.stringify(r.after_data)}</span> },
      ]} />
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} href={(p) => `/admin/audit-logs?q=${sp.q ?? ""}&page=${p}`} />
    </div>
  );
}
