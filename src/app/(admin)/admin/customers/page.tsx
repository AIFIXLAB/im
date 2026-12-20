import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable, SearchBar } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/tables/pagination";
import { RpcButton } from "@/components/common/rpc-button";
import Link from "next/link";
import { dateOnly } from "@/lib/utils/format";
export const metadata = { title: "ลูกค้า" };
const PAGE = 25;
export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams; const page = Math.max(1, Number(sp.page ?? 1));
  const supabase = await createClient();
  let q = supabase.from("profiles").select("id,full_name,email,phone,status,created_at,user_roles!inner(role)", { count: "exact" }).eq("user_roles.role", "customer")
    .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.q) { const s = sp.q.replace(/[%,()]/g, ""); q = q.or(`full_name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`); }
  const { data, count, error } = await q;
  if (error) throw error;
  const ids = (data ?? []).map((d) => d.id);
  const [{ data: orders }, { data: tickets }] = await Promise.all([
    supabase.from("orders").select("customer_id").in("customer_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
    supabase.from("support_tickets").select("created_by").in("created_by", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
  ]);
  const cnt = (arr: { [k: string]: string }[] | null, key: string, id: string) => (arr ?? []).filter((x) => x[key] === id).length;
  type Row = NonNullable<typeof data>[number];
  return (
    <div>
      <PageHeader title="ลูกค้า" subtitle={`${count ?? 0} บัญชี`} />
      <SearchBar action="/admin/customers" q={sp.q} placeholder="ชื่อ / อีเมล / เบอร์โทร" />
      <DataTable<Row> rows={data ?? []} rowKey={(r) => r.id} columns={[
        { key: "n", header: "ชื่อ", cell: (r) => <b>{r.full_name || "-"}</b> },
        { key: "e", header: "ติดต่อ", cell: (r) => <>{r.email}<span className="block text-xs text-ink-muted">{r.phone}</span></> },
        { key: "o", header: "ออเดอร์", cell: (r) => <Link className="text-brand" href={`/admin/orders?customer=${r.id}`}>{cnt(orders as never, "customer_id", r.id)}</Link> },
        { key: "t", header: "ร้องเรียน", cell: (r) => cnt(tickets as never, "created_by", r.id) },
        { key: "s", header: "สถานะ", cell: (r) => <Badge tone={r.status === "suspended" ? "red" : "green"}>{r.status === "suspended" ? "ระงับ" : "ใช้งาน"}</Badge> },
        { key: "d", header: "สมัคร", cell: (r) => dateOnly(r.created_at) },
        { key: "a", header: "", cell: (r) => <RpcButton size="sm" variant={r.status === "suspended" ? "secondary" : "ghost"} fn="admin_set_customer_status"
          args={{ p_user: r.id, p_status: r.status === "suspended" ? "active" : "suspended" }} promptArg="p_reason" revalidate="/admin/customers">{r.status === "suspended" ? "เปิดบัญชี" : "ระงับ"}</RpcButton> },
      ]} />
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} href={(p) => `/admin/customers?q=${sp.q ?? ""}&page=${p}`} />
    </div>
  );
}
