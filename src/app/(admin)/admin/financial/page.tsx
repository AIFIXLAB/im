import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatCard } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ExpenseForm } from "@/features/admin/expense-form";
import { baht, bangkokDayStart, dateOnly } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
export const metadata = { title: "การเงิน" };
const RANGES: Record<string, number> = { today: 0, "7d": -6, "30d": -29, all: -3650 };
export default async function Financial({ searchParams }: { searchParams: Promise<{ range?: string; mode?: string }> }) {
  const sp = await searchParams; const range = RANGES[sp.range ?? ""] !== undefined ? sp.range! : "30d";
  const test = sp.mode !== "live";
  const supabase = await createClient();
  const from = bangkokDayStart(RANGES[range]); const to = bangkokDayStart(1);
  const [{ data, error }, { data: expenses }] = await Promise.all([
    supabase.rpc("admin_financial_summary", { p_from: from, p_to: to, p_test: test }),
    supabase.from("operating_expenses").select("*").eq("is_test", test).order("incurred_on", { ascending: false }).limit(20),
  ]);
  if (error) throw error;
  const f = data as Record<string, number>;
  const v = (k: string) => Number(f[k] ?? 0);
  const net = v("platform_revenue") - v("operating_expenses") - v("platform_sponsored_delivery");
  const link = (patch: Record<string, string>) => `/admin/financial?${new URLSearchParams({ range, mode: test ? "test" : "live", ...patch })}`;
  return (
    <div className="space-y-4">
      <PageHeader title="Financial Dashboard" subtitle="แยกรายได้แพลตฟอร์มออกจากเงินที่ต้องจ่ายร้านและไรเดอร์อย่างชัดเจน" />
      <div className="flex flex-wrap gap-2">
        {Object.keys(RANGES).map((k) => <Link key={k} href={link({ range: k })} className={cn("rounded-full border px-3 py-1.5 text-sm", range === k ? "border-brand bg-brand text-white" : "border-line bg-white")}>{{ today: "วันนี้", "7d": "7 วัน", "30d": "30 วัน", all: "ทั้งหมด" }[k]}</Link>)}
        <span className="mx-2 border-l border-line" />
        <Link href={link({ mode: "test" })} className={cn("rounded-full border px-3 py-1.5 text-sm", test ? "border-warn bg-warn text-white" : "border-line bg-white")}>ข้อมูลทดสอบ (Mock)</Link>
        <Link href={link({ mode: "live" })} className={cn("rounded-full border px-3 py-1.5 text-sm", !test ? "border-success bg-success text-white" : "border-line bg-white")}>ข้อมูลจริง</Link>
      </div>
      {test && <p className="rounded-xl bg-warn-light p-3 text-sm text-[#B7791F]">กำลังแสดงข้อมูลจำลอง (Mock) — ไม่ใช่รายได้จริงของบริษัท</p>}
      <h2 className="font-semibold">Platform Revenue (รายได้บริษัท)</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="ค่าสมาชิกร้าน" value={baht(v("subscription_revenue"))} tone="green" /><StatCard label="ค่าพื้นที่โฆษณา" value={baht(v("ads_revenue"))} tone="green" />
        <StatCard label="บริการเสริม" value={baht(v("addon_revenue"))} tone="green" /><StatCard label="รวมรายได้แพลตฟอร์ม" value={baht(v("platform_revenue"))} tone="green" />
      </div>
      <h2 className="font-semibold">เงินที่ผ่านระบบแต่ไม่ใช่รายได้บริษัท</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Merchant Sales (ยอดขายร้าน)" value={baht(v("merchant_sales"))} tone="blue" hint={`${v("orders_delivered")} ออเดอร์สำเร็จ`} />
        <StatCard label="ยอดค้างจ่ายร้าน" value={baht(v("merchant_payable"))} tone="blue" />
        <StatCard label="Delivery Fee Collection" value={baht(v("delivery_fee_collected"))} tone="purple" hint="เก็บจากลูกค้า (ส่งต่อให้ไรเดอร์)" />
        <StatCard label="Rider Payout" value={baht(v("rider_payable"))} tone="purple" hint={`รอจ่าย ${baht(v("rider_payout_pending"))} · จ่ายแล้ว ${baht(v("rider_payout_paid"))}`} />
        <StatCard label="ส่วนลดค่าส่งที่ร้านสนับสนุน" value={baht(v("delivery_sponsorship"))} tone="blue" />
        <StatCard label="Refunds" value={baht(v("refunds"))} tone="red" />
      </div>
      <h2 className="font-semibold">Operating Expenses & กำไรขาดทุน</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="ค่าใช้จ่ายระบบ/ดำเนินงาน" value={baht(v("operating_expenses"))} tone="red" />
        <StatCard label="ส่วนลดค่าส่งที่ IM สนับสนุน" value={baht(v("platform_sponsored_delivery"))} tone="red" />
        <StatCard label="รายได้สุทธิ (กำไร/ขาดทุน)" value={baht(net)} tone={net >= 0 ? "green" : "red"} hint="รายได้แพลตฟอร์ม − ค่าใช้จ่าย − ส่วนลดที่ IM จ่าย" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="บันทึกค่าใช้จ่าย" /><CardBody><ExpenseForm /></CardBody></Card>
        <Card><CardHeader title="ค่าใช้จ่ายล่าสุด" /><CardBody><ul className="text-sm">{(expenses ?? []).map((e) => <li key={e.id} className="flex justify-between border-t border-line py-1.5"><span>{e.category} <span className="text-xs text-ink-muted">{dateOnly(e.incurred_on)} {e.note}</span></span><b>{baht(e.amount)}</b></li>)}{!expenses?.length && <li className="text-ink-muted">ยังไม่มี</li>}</ul></CardBody></Card>
      </div>
    </div>
  );
}
