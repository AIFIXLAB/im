import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatCard } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BarChart } from "@/components/charts/bar-chart";
import { baht, bangkokDayStart, num } from "@/lib/utils/format";
export const metadata = { title: "รายงานธุรกิจ" };
export default async function Reports() {
  const supabase = await createClient();
  const since = bangkokDayStart(-29);
  const [rs, ra, rp, re, rd, cu, { data: orders }, { data: fin }, { data: topRest }] = await Promise.all([
    supabase.from("restaurants").select("id", { count: "exact", head: true }).not("submitted_at", "is", null),
    supabase.from("restaurants").select("id", { count: "exact", head: true }).eq("verification_status", "approved"),
    supabase.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "expired"),
    supabase.from("riders").select("user_id", { count: "exact", head: true }).eq("verification_status", "approved"),
    supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    supabase.from("orders").select("placed_at,status,food_subtotal,food_discount,delivery_fee,rider_fee,restaurant_id").gte("placed_at", since),
    supabase.rpc("admin_financial_summary", { p_from: since, p_to: bangkokDayStart(1), p_test: true }),
    supabase.from("restaurants").select("id,name"),
  ]);
  const delivered = (orders ?? []).filter((o) => o.status === "DELIVERED");
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(bangkokDayStart(i - 29)); return d; });
  const key = (d: Date | string) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const byDay = days.map((d) => ({ label: d.toLocaleDateString("th-TH", { day: "numeric", timeZone: "Asia/Bangkok" }), value: (orders ?? []).filter((o) => key(o.placed_at) === key(d)).length }));
  const gmv = delivered.reduce((s, o) => s + Number(o.food_subtotal) - Number(o.food_discount), 0);
  const fees = delivered.reduce((s, o) => s + Number(o.delivery_fee), 0);
  const riderPay = delivered.reduce((s, o) => s + Number(o.rider_fee), 0);
  const perRest = Object.entries(delivered.reduce<Record<string, number>>((m, o) => ({ ...m, [o.restaurant_id]: (m[o.restaurant_id] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const f = (fin ?? {}) as Record<string, number>;
  return (
    <div className="space-y-4">
      <PageHeader title="รายงานธุรกิจ (30 วัน)" subtitle="ใช้ข้อมูลจำลองในระยะทดสอบ" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="ร้านสมัคร" value={num(rs.count)} /><StatCard label="ร้านใช้งาน" value={num(ra.count)} tone="green" /><StatCard label="ร้านจ่ายสมาชิก" value={num(rp.count)} tone="blue" />
        <StatCard label="ร้านหมดสมาชิก" value={num(re.count)} tone="red" /><StatCard label="ไรเดอร์" value={num(rd.count)} tone="purple" /><StatCard label="ลูกค้า" value={num(cu.count)} tone="blue" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="ออเดอร์" value={num(orders?.length)} /><StatCard label="มูลค่าอาหาร" value={baht(gmv)} tone="blue" /><StatCard label="ค่าส่ง" value={baht(fees)} tone="purple" />
        <StatCard label="ค่ารอบไรเดอร์" value={baht(riderPay)} tone="purple" /><StatCard label="รายได้สมาชิก" value={baht(f.subscription_revenue ?? 0)} tone="green" /><StatCard label="รายได้โฆษณา" value={baht(f.ads_revenue ?? 0)} tone="green" />
      </div>
      <Card><CardHeader title="จำนวนออเดอร์รายวัน" /><CardBody><BarChart data={byDay} /></CardBody></Card>
      <Card><CardHeader title="ร้านที่มีออเดอร์สำเร็จมากที่สุด" /><CardBody><ul className="text-sm">{perRest.map(([id, n]) => <li key={id} className="flex justify-between border-t border-line py-1.5"><span>{topRest?.find((r) => r.id === id)?.name}</span><b>{n}</b></li>)}{!perRest.length && <li className="text-ink-muted">ยังไม่มีข้อมูล</li>}</ul></CardBody></Card>
    </div>
  );
}
