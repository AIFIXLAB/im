import Link from "next/link";
import { Star } from "lucide-react";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { dateOnly } from "@/lib/utils/format";
export const metadata = { title: "รีวิวของฉัน" };
export default async function Reviews() {
  const ctx = await requireRole("customer");
  const supabase = await createClient();
  const [{ data: mine }, { data: delivered }] = await Promise.all([
    supabase.from("reviews").select("id,order_id,restaurant_rating,rider_rating,comment,created_at,restaurants(name)").eq("customer_id", ctx.userId).order("created_at", { ascending: false }),
    supabase.from("orders").select("id,order_no,delivered_at,restaurants(name)").eq("customer_id", ctx.userId).eq("status", "DELIVERED").order("delivered_at", { ascending: false }).limit(20),
  ]);
  const reviewed = new Set((mine ?? []).map((r) => r.order_id));
  const todo = (delivered ?? []).filter((o) => !reviewed.has(o.id));
  return (
    <div className="p-4">
      <PageHeader title="รีวิว" back="/customer/profile" />
      {todo.length > 0 && <>
        <h2 className="mb-2 font-semibold">รอรีวิว</h2>
        <div className="mb-5 space-y-2">{todo.map((o) => (
          <Link key={o.id} href={`/customer/tracking/${o.id}`} className="flex items-center justify-between rounded-2xl bg-white p-3 shadow-card">
            <span><b>{(o.restaurants as unknown as { name: string })?.name}</b><span className="block text-xs text-ink-muted">#{o.order_no} · {dateOnly(o.delivered_at)}</span></span>
            <span className="text-sm text-brand">ให้คะแนน</span></Link>))}</div>
      </>}
      <h2 className="mb-2 font-semibold">รีวิวที่เขียนแล้ว</h2>
      {!mine?.length ? <EmptyState title="ยังไม่มีรีวิว" /> : <div className="space-y-2">{mine.map((r) => (
        <div key={r.id} className="rounded-2xl bg-white p-3 shadow-card">
          <p className="font-medium">{(r.restaurants as unknown as { name: string })?.name}</p>
          <p className="flex items-center gap-1 text-sm">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-4 w-4 ${i < r.restaurant_rating ? "fill-warn text-warn" : "text-line"}`} />)}<span className="ml-2 text-xs text-ink-muted">{dateOnly(r.created_at)}</span></p>
          {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
        </div>))}</div>}
    </div>
  );
}
