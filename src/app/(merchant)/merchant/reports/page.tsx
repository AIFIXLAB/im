import Link from "next/link";
import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatCard } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BarChart } from "@/components/charts/bar-chart";
import { baht } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export const metadata = { title: "รายงานยอดขาย" };
const RANGES = { "1": "วันนี้", "7": "7 วัน", "30": "30 วัน" } as const;

export default async function Reports({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days = "7" } = await searchParams;
  const d = (["1", "7", "30"].includes(days) ? days : "7") as keyof typeof RANGES;
  const { restaurant: r } = await getMerchant({ need: "view_reports" });
  const supabase = await createClient();
  const { data } = await supabase.rpc("merchant_stats", { p_restaurant: r.id, p_days: Number(d) });
  const s = data as { sales: number; orders: number; completed: number; cancelled: number; top_items: { name: string; qty: number; total: number }[]; daily: { day: string; sales: number; orders: number }[] };
  const label = (day: string) => new Date(day).toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  return (
    <div className="space-y-4">
      <PageHeader title="รายงานยอดขาย" subtitle="ยอดขายอาหารเต็มจำนวน — IM ไม่หัก GP" />
      <div className="flex gap-2">{Object.entries(RANGES).map(([k, l]) => <Link key={k} href={`/merchant/reports?days=${k}`} className={cn("rounded-full border px-4 py-1.5 text-sm", k === d ? "border-brand bg-brand text-white" : "border-line bg-white")}>{l}</Link>)}</div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="ยอดขาย" value={baht(s.sales)} /><StatCard label="ออเดอร์" value={s.orders} tone="blue" />
        <StatCard label="สำเร็จ" value={s.completed} tone="green" /><StatCard label="ยกเลิก" value={s.cancelled} tone="red" hint={s.orders ? `${Math.round((s.cancelled / s.orders) * 100)}% ของออเดอร์` : undefined} />
      </div>
      {d !== "1" && <Card><CardHeader title="ยอดขายรายวัน" /><CardBody><BarChart data={s.daily.map((x) => ({ label: label(x.day), value: Number(x.sales) }))} format={(v) => baht(v)} /></CardBody></Card>}
      {d !== "1" && <Card><CardHeader title="จำนวนออเดอร์รายวัน" /><CardBody><BarChart color="#2F80ED" data={s.daily.map((x) => ({ label: label(x.day), value: Number(x.orders) }))} /></CardBody></Card>}
      <Card><CardHeader title="เมนูขายดี" /><CardBody>
        {!s.top_items.length ? <p className="text-sm text-ink-muted">ยังไม่มีข้อมูลในช่วงนี้</p> :
          <table className="w-full text-sm"><thead className="text-left text-xs text-ink-muted"><tr><th className="py-1">เมนู</th><th>จำนวน</th><th className="text-right">ยอดขาย</th></tr></thead>
            <tbody className="divide-y divide-line">{s.top_items.map((t) => <tr key={t.name}><td className="py-2">{t.name}</td><td>{t.qty}</td><td className="text-right font-semibold">{baht(t.total)}</td></tr>)}</tbody></table>}
      </CardBody></Card>
    </div>
  );
}
