import Link from "next/link";
import { Activity, AlertTriangle, Bike, CheckCircle2, ClipboardList, Crown, Megaphone, Receipt, Store, Users, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatCard } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart } from "@/components/charts/bar-chart";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { baht, num } from "@/lib/utils/format";

export const metadata = { title: "แดชบอร์ด" };
export default async function Overview() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview");
  if (error) throw error;
  const s = data as Record<string, number> & { orders_7d: { day: string; count: number }[]; test_mode: boolean };
  return (
    <div className="space-y-5">
      <RealtimeRefresh channel="admin-overview" subs={[{ table: "orders" }]} />
      <PageHeader title="แดชบอร์ดระบบ IM" subtitle="ภาพรวมแบบ Real-time" action={s.test_mode ? <Badge tone="yellow">TEST ENVIRONMENT</Badge> : <Badge tone="green">PRODUCTION</Badge>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <StatCard label="ร้านทั้งหมด" value={num(s.restaurants_total)} icon={<Store className="h-4 w-4" />} hint={`เปิดอยู่ ${num(s.restaurants_active)}`} />
        <StatCard label="ร้านรออนุมัติ" value={num(s.restaurants_pending)} icon={<Store className="h-4 w-4" />} tone="purple" />
        <StatCard label="ร้านหมดสมาชิก" value={num(s.restaurants_expired)} icon={<Crown className="h-4 w-4" />} tone="red" />
        <StatCard label="ไรเดอร์ทั้งหมด" value={num(s.riders_total)} icon={<Bike className="h-4 w-4" />} tone="green" hint={`ออนไลน์ ${num(s.riders_online)} · รอตรวจ ${num(s.riders_pending)}`} />
        <StatCard label="ลูกค้าทั้งหมด" value={num(s.customers_total)} icon={<Users className="h-4 w-4" />} tone="blue" />
        <StatCard label="ออเดอร์วันนี้" value={num(s.orders_today)} icon={<ClipboardList className="h-4 w-4" />} />
        <StatCard label="กำลังดำเนินการ" value={num(s.orders_in_progress)} icon={<Activity className="h-4 w-4" />} tone="blue" hint={`กำลังหาไรเดอร์ ${num(s.searching_rider)}`} />
        <StatCard label="สำเร็จวันนี้" value={num(s.orders_delivered_today)} icon={<CheckCircle2 className="h-4 w-4" />} tone="green" />
        <StatCard label="ยกเลิกวันนี้" value={num(s.orders_cancelled_today)} icon={<XCircle className="h-4 w-4" />} tone="red" />
        <StatCard label="รายได้สมาชิก" value={baht(s.subscription_revenue)} icon={<Crown className="h-4 w-4" />} tone="green" hint="สะสม" />
        <StatCard label="รายได้สนับสนุนร้าน" value={baht(s.ads_revenue)} icon={<Megaphone className="h-4 w-4" />} tone="purple" hint="สะสม" />
        <StatCard label="ค่าใช้จ่าย" value={baht(s.expenses)} icon={<Receipt className="h-4 w-4" />} tone="red" hint="สะสม" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="ออเดอร์ 7 วันล่าสุด" /><CardBody>
          <BarChart data={s.orders_7d.map((d) => ({ label: new Date(d.day).toLocaleDateString("th-TH", { day: "numeric", month: "short" }), value: d.count }))} />
        </CardBody></Card>
        <Card><CardHeader title="สถานะระบบ" /><CardBody className="space-y-3 text-sm">
          <p className="flex justify-between"><span>ฐานข้อมูล (Supabase)</span><Badge tone="green">เชื่อมต่อแล้ว</Badge></p>
          <p className="flex justify-between"><span>ข้อผิดพลาด 24 ชม.</span><Badge tone={s.errors_24h ? "red" : "green"}>{s.errors_24h}</Badge></p>
          <p className="flex justify-between"><span>เรื่องร้องเรียนเปิดอยู่</span><Link href="/admin/support"><Badge tone={s.open_tickets ? "yellow" : "green"}>{s.open_tickets}</Badge></Link></p>
          <p className="flex justify-between"><span>การชำระเงิน</span><Badge tone="yellow">{s.test_mode ? "Mock" : "ยังไม่เชื่อม Provider"}</Badge></p>
          <p className="flex justify-between"><span>แผนที่ / เส้นทาง</span><Badge tone="yellow">ประมาณจากเส้นตรง</Badge></p>
          {s.searching_rider > 0 && <p className="flex gap-2 rounded-xl bg-warn-light p-2 text-[#B7791F]"><AlertTriangle className="h-4 w-4" />มี {s.searching_rider} ออเดอร์รอไรเดอร์</p>}
        </CardBody></Card>
      </div>
      <p className="text-xs text-ink-muted">รายได้บริษัทนับเฉพาะค่าสมาชิกและค่าพื้นที่สนับสนุน — เงินค่าอาหารและค่ารอบที่ต้องจ่ายร้าน/ไรเดอร์ไม่นับเป็นรายได้ · ดูรายละเอียดที่ <Link href="/admin/financial" className="text-brand">การเงิน</Link></p>
    </div>
  );
}
