import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable } from "@/components/tables/data-table";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { Badge } from "@/components/ui/badge";
import { TestBadge } from "@/components/common/states";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { ACTIVE_STATUSES, STATUS_LABEL } from "@/features/orders/status";
import { baht, timeOnly } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { OrderStatus } from "@/types/domain";

export const metadata = { title: "ออเดอร์ (สด)" };
type Row = { id: string; order_no: string; status: OrderStatus; food_subtotal: number; delivery_fee: number; placed_at: string; updated_at: string; is_test: boolean;
  issue_flag: string | null; payment_status: string; dispatch_started_at: string | null; restaurants: { name: string }; riders: { full_name: string } | null; delivery_address: { contact_name?: string } };

function issue(o: Row) {
  const mins = (Date.now() - new Date(o.updated_at).getTime()) / 60000;
  if (o.issue_flag) return o.issue_flag;
  if (o.status === "SEARCHING_RIDER" && o.dispatch_started_at && (Date.now() - new Date(o.dispatch_started_at).getTime()) / 60000 > 10) return "หาไรเดอร์นานเกิน 10 นาที";
  if (o.status === "PENDING_RESTAURANT" && mins > 5) return "ร้านยังไม่ตอบรับเกิน 5 นาที";
  if (o.status === "CREATED" && o.payment_status === "pending") return "รอชำระเงิน";
  return null;
}

export default async function LiveOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("orders").select("id,order_no,status,food_subtotal,delivery_fee,placed_at,updated_at,is_test,issue_flag,payment_status,dispatch_started_at,delivery_address,restaurants(name),riders(full_name)")
    .order("placed_at", { ascending: false }).limit(200);
  q = status ? q.eq("status", status) : q.in("status", ACTIVE_STATUSES);
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []) as unknown as Row[];
  return (
    <div>
      <RealtimeRefresh channel="admin-live" subs={[{ table: "orders" }]} />
      <PageHeader title="ออเดอร์แบบ Real-time" subtitle={`${rows.length} รายการ · อัปเดตอัตโนมัติ`} />
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        <Link href="/admin/live-orders" className={cn("shrink-0 rounded-full border px-3 py-1.5 text-sm", !status ? "border-brand bg-brand text-white" : "border-line bg-white")}>กำลังดำเนินการ</Link>
        {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((s) => <Link key={s} href={`/admin/live-orders?status=${s}`} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-sm", status === s ? "border-brand bg-brand text-white" : "border-line bg-white")}>{STATUS_LABEL[s]}</Link>)}
      </div>
      <DataTable rows={rows} rowKey={(r) => r.id} empty="ไม่มีออเดอร์ในสถานะนี้" columns={[
        { key: "id", header: "Order ID", cell: (r) => <Link href={`/admin/orders/${r.id}`} className="font-semibold text-brand">#{r.order_no}</Link> },
        { key: "c", header: "ลูกค้า", cell: (r) => r.delivery_address?.contact_name ?? "-" },
        { key: "r", header: "ร้าน", cell: (r) => r.restaurants?.name },
        { key: "rd", header: "ไรเดอร์", cell: (r) => r.riders?.full_name ?? <span className="text-ink-soft">-</span> },
        { key: "f", header: "ยอดอาหาร", cell: (r) => baht(r.food_subtotal), className: "text-right" },
        { key: "d", header: "ค่าส่ง", cell: (r) => baht(r.delivery_fee), className: "text-right" },
        { key: "s", header: "สถานะ", cell: (r) => <span className="flex items-center gap-1"><OrderStatusBadge status={r.status} />{r.is_test && <TestBadge />}</span> },
        { key: "t", header: "เวลา", cell: (r) => timeOnly(r.placed_at) },
        { key: "i", header: "ปัญหา", cell: (r) => { const x = issue(r); return x ? <Badge tone="red">{x}</Badge> : <span className="text-ink-soft">-</span>; } },
      ]} />
    </div>
  );
}
