import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { RpcButton } from "@/components/common/rpc-button";
import { Pagination } from "@/components/tables/pagination";
import { dateTime } from "@/lib/utils/format";
export const metadata = { title: "รีวิว" };
export default async function AdminReviews({ searchParams }: { searchParams: Promise<{ restaurant?: string; page?: string }> }) {
  const sp = await searchParams; const page = Math.max(1, Number(sp.page ?? 1));
  const supabase = await createClient();
  let q = supabase.from("reviews").select("*, restaurants(name), orders(order_no)", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * 30, page * 30 - 1);
  if (sp.restaurant) q = q.eq("restaurant_id", sp.restaurant);
  const { data, count } = await q;
  type Row = NonNullable<typeof data>[number];
  return (
    <div><PageHeader title="รีวิว" subtitle="ซ่อนรีวิวที่ไม่เหมาะสมได้ (ต้องระบุเหตุผล)" />
      <DataTable<Row> rows={data ?? []} rowKey={(r) => r.id} columns={[
        { key: "r", header: "ร้าน", cell: (r) => (r.restaurants as { name: string }).name }, { key: "o", header: "ออเดอร์", cell: (r) => `#${(r.orders as { order_no: string }).order_no}` },
        { key: "s", header: "คะแนนร้าน/ไรเดอร์", cell: (r) => `${"★".repeat(r.restaurant_rating)} / ${r.rider_rating ?? "-"}` },
        { key: "c", header: "ความเห็น", cell: (r) => <span className="line-clamp-2 max-w-md">{r.comment}</span> }, { key: "d", header: "เวลา", cell: (r) => dateTime(r.created_at) },
        { key: "h", header: "", cell: (r) => <div className="flex items-center gap-2">{r.is_hidden && <Badge>ซ่อนอยู่</Badge>}
          <RpcButton size="sm" variant="ghost" fn="admin_hide_review" args={{ p_review: r.id, p_hidden: !r.is_hidden }} promptArg="p_reason" revalidate="/admin/reviews">{r.is_hidden ? "แสดง" : "ซ่อน"}</RpcButton></div> },
      ]} />
      <Pagination page={page} total={count ?? 0} pageSize={30} href={(p) => `/admin/reviews?page=${p}`} />
    </div>
  );
}
