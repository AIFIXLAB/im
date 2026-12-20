import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { TestBadge } from "@/components/common/states";
import { Pagination } from "@/components/tables/pagination";
import { PAY } from "@/features/admin/labels";
import { baht, dateTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
export const metadata = { title: "ธุรกรรม" };
const PAGE = 40;
export default async function Payments({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const sp = await searchParams; const tab = sp.tab ?? "payments"; const page = Math.max(1, Number(sp.page ?? 1));
  const supabase = await createClient();
  const range = [(page - 1) * PAGE, page * PAGE - 1] as const;
  const [pay, ref, led] = await Promise.all([
    tab === "payments" ? supabase.from("payments").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(...range) : null,
    tab === "refunds" ? supabase.from("refunds").select("*, orders(order_no)", { count: "exact" }).order("created_at", { ascending: false }).range(...range) : null,
    tab === "ledger" ? supabase.from("payment_transactions").select("*, orders(order_no)", { count: "exact" }).order("created_at", { ascending: false }).range(...range) : null,
  ]);
  const count = (pay ?? ref ?? led)?.count ?? 0;
  return (
    <div>
      <PageHeader title="ธุรกรรมการเงิน" subtitle="ระยะทดสอบ: Mock Payment ทั้งหมด (ติดป้าย TEST) · ระยะจริง: PromptPay / โอน / บัตร / COD (ต้องเชื่อมผู้ให้บริการ)" />
      <div className="mb-4 flex gap-2">{[["payments", "การชำระเงิน"], ["refunds", "การคืนเงิน"], ["ledger", "บัญชีแยกประเภท"]].map(([k, l]) =>
        <Link key={k} href={`/admin/payments?tab=${k}`} className={cn("rounded-full border px-4 py-1.5 text-sm", tab === k ? "border-brand bg-brand text-white" : "border-line bg-white")}>{l}</Link>)}</div>
      {pay && <DataTable rows={pay.data ?? []} rowKey={(r) => r.id} columns={[
        { key: "d", header: "เวลา", cell: (r) => dateTime(r.created_at) }, { key: "p", header: "ประเภท", cell: (r) => r.purpose },
        { key: "m", header: "ช่องทาง", cell: (r) => <>{r.method}/{r.provider} {r.is_test && <TestBadge />}</> },
        { key: "s", header: "สถานะ", cell: (r) => <Badge tone={PAY[r.status][1]}>{PAY[r.status][0]}</Badge> },
        { key: "o", header: "อ้างอิง", cell: (r) => r.order_id ? <Link className="text-brand" href={`/admin/orders/${r.order_id}`}>ออเดอร์</Link> : r.invoice_id ? "ค่าสมาชิก" : "-" },
        { key: "a", header: "จำนวน", cell: (r) => baht(r.amount), className: "text-right" }]} />}
      {ref && <DataTable rows={ref.data ?? []} rowKey={(r) => r.id} columns={[
        { key: "d", header: "เวลา", cell: (r) => dateTime(r.created_at) }, { key: "o", header: "ออเดอร์", cell: (r) => r.order_id ? <Link className="text-brand" href={`/admin/orders/${r.order_id}`}>#{(r.orders as { order_no: string } | null)?.order_no}</Link> : "-" },
        { key: "r", header: "เหตุผล", cell: (r) => r.reason }, { key: "s", header: "สถานะ", cell: (r) => <>{r.status} {r.is_test && <TestBadge />}</> },
        { key: "a", header: "จำนวน", cell: (r) => baht(r.amount), className: "text-right" }]} />}
      {led && <DataTable rows={led.data ?? []} rowKey={(r) => r.id} columns={[
        { key: "d", header: "เวลา", cell: (r) => dateTime(r.created_at) }, { key: "acc", header: "บัญชี", cell: (r) => <>{r.account} {r.is_test && <TestBadge />}</> },
        { key: "desc", header: "รายละเอียด", cell: (r) => r.description }, { key: "o", header: "ออเดอร์", cell: (r) => (r.orders as { order_no: string } | null)?.order_no ?? "-" },
        { key: "a", header: "จำนวน", cell: (r) => baht(r.amount), className: "text-right" }]} />}
      <Pagination page={page} total={count} pageSize={PAGE} href={(p) => `/admin/payments?tab=${tab}&page=${p}`} />
    </div>
  );
}
