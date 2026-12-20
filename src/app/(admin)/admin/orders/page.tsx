import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable, SearchBar } from "@/components/tables/data-table";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { Pagination } from "@/components/tables/pagination";
import { TestBadge } from "@/components/common/states";
import { STATUS_LABEL } from "@/features/orders/status";
import { baht, dateTime } from "@/lib/utils/format";
import type { OrderStatus } from "@/types/domain";
export const metadata = { title: "ค้นหาออเดอร์" };
const PAGE = 30;
export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; customer?: string; page?: string }> }) {
  const sp = await searchParams; const page = Math.max(1, Number(sp.page ?? 1));
  const supabase = await createClient();
  let q = supabase.from("orders").select("id,order_no,status,total_amount,rider_fee,placed_at,is_test,payment_method,payment_status,restaurants(name),riders(full_name)", { count: "exact" })
    .order("placed_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.q) q = q.ilike("order_no", `%${sp.q.replace(/[%,()]/g, "").toUpperCase()}%`);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.customer) q = q.eq("customer_id", sp.customer);
  const { data, count, error } = await q;
  if (error) throw error;
  type Row = NonNullable<typeof data>[number];
  return (
    <div>
      <PageHeader title="ออเดอร์ทั้งหมด" subtitle={`${count ?? 0} รายการ`} />
      <SearchBar action="/admin/orders" q={sp.q} placeholder="เลขออเดอร์ เช่น IM10000001">
        <select name="status" defaultValue={sp.status ?? ""} className="h-11 rounded-xl border border-line bg-white px-3"><option value="">ทุกสถานะ</option>
          {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </SearchBar>
      <DataTable<Row> rows={data ?? []} rowKey={(r) => r.id} columns={[
        { key: "n", header: "Order", cell: (r) => <Link href={`/admin/orders/${r.id}`} className="font-semibold text-brand">#{r.order_no} {r.is_test && <TestBadge />}</Link> },
        { key: "r", header: "ร้าน", cell: (r) => (r.restaurants as unknown as { name: string })?.name },
        { key: "rd", header: "ไรเดอร์", cell: (r) => (r.riders as unknown as { full_name: string } | null)?.full_name ?? "-" },
        { key: "s", header: "สถานะ", cell: (r) => <OrderStatusBadge status={r.status as OrderStatus} /> },
        { key: "p", header: "ชำระ", cell: (r) => `${r.payment_method} / ${r.payment_status}` },
        { key: "t", header: "ยอดรวม", cell: (r) => baht(r.total_amount), className: "text-right" },
        { key: "d", header: "เวลา", cell: (r) => dateTime(r.placed_at) },
      ]} />
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} href={(p) => `/admin/orders?q=${sp.q ?? ""}&status=${sp.status ?? ""}&page=${p}`} />
    </div>
  );
}
