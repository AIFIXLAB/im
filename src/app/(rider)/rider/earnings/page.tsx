import { getRider } from "@/features/rider/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatCard } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, TestBadge } from "@/components/common/states";
import { Pagination } from "@/components/tables/pagination";
import { baht, dateTime, km } from "@/lib/utils/format";
export const metadata = { title: "รายได้" };
export default async function Earnings({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: pg } = await searchParams; const page = Math.max(1, Number(pg ?? 1));
  const { ctx } = await getRider();
  const supabase = await createClient();
  const [{ data: e }, { data: rows, count }] = await Promise.all([
    supabase.rpc("rider_earnings"),
    supabase.from("delivery_records").select("id,rider_fee,wait_compensation,cancel_compensation,payout_status,delivered_at,created_at,is_test,orders(order_no,distance_km)", { count: "exact" })
      .eq("rider_id", ctx.userId).order("created_at", { ascending: false }).range((page - 1) * 20, page * 20 - 1),
  ]);
  const s = (e ?? {}) as Record<string, number>;
  return (
    <div className="space-y-3 p-4">
      <PageHeader title="รายได้" subtitle="ค่ารอบเต็มจำนวน IM ไม่หักเปอร์เซ็นต์" />
      <div className="grid grid-cols-3 gap-2"><StatCard label="วันนี้" value={baht(s.today)} /><StatCard label="สัปดาห์นี้" value={baht(s.week)} tone="blue" /><StatCard label="เดือนนี้" value={baht(s.month)} tone="green" /></div>
      <div className="grid grid-cols-2 gap-2"><StatCard label="รอโอน" value={baht(s.pending)} tone="purple" /><StatCard label="จ่ายแล้ว" value={baht(s.paid)} tone="green" hint={`${s.trips_month ?? 0} รอบในเดือนนี้`} /></div>
      <Card><CardHeader title="ค่ารอบแต่ละรายการ" /><CardBody>
        {!rows?.length ? <EmptyState title="ยังไม่มีรายได้" /> : (
          <ul className="divide-y divide-line text-sm">{rows.map((r) => { const o = r.orders as unknown as { order_no: string; distance_km: number }; const total = Number(r.rider_fee) + Number(r.wait_compensation) + Number(r.cancel_compensation); return (
            <li key={r.id} className="flex items-center gap-2 py-2.5">
              <span className="flex-1">#{o?.order_no} · {km(o?.distance_km)}<span className="block text-xs text-ink-muted">{dateTime(r.delivered_at ?? r.created_at)}
                {Number(r.wait_compensation) > 0 && ` · ค่ารอ ${baht(r.wait_compensation)}`}{Number(r.cancel_compensation) > 0 && ` · ค่าชดเชยยกเลิก ${baht(r.cancel_compensation)}`}</span></span>
              {r.is_test && <TestBadge />}<Badge tone={r.payout_status === "paid" ? "green" : "yellow"}>{r.payout_status === "paid" ? "จ่ายแล้ว" : "รอจ่าย"}</Badge><b>{baht(total)}</b></li>); })}</ul>
        )}
        <Pagination page={page} total={count ?? 0} pageSize={20} href={(p) => `/rider/earnings?page=${p}`} />
      </CardBody></Card>
    </div>
  );
}
