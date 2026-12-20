import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatCard } from "@/components/common/page-header";
import { DataTable } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { RpcButton } from "@/components/common/rpc-button";
import { SUB } from "@/features/admin/labels";
import { dateOnly, daysLeft, baht } from "@/lib/utils/format";
export const metadata = { title: "สมาชิกร้านค้า" };
export default async function Subs({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("subscriptions").select("*, restaurants(id,name,status), subscription_invoices(amount,status,created_at,is_test)").order("updated_at", { ascending: false });
  if (s) q = q.eq("status", s);
  const { data } = await q;
  const all = data ?? [];
  const end = (x: (typeof all)[number]) => (x.status === "trial" ? x.trial_end : x.current_period_end);
  type Row = (typeof all)[number];
  return (
    <div className="space-y-4">
      <PageHeader title="สมาชิกร้านค้า" subtitle="399 บาท/เดือน · ทดลอง 30 วันหลังอนุมัติ · ไม่มีแพ็กเกจอื่น"
        action={<RpcButton fn="refresh_subscriptions" args={{}} variant="outline" success="ตรวจสอบวันหมดอายุแล้ว" revalidate="/admin/subscriptions">ตรวจสอบหมดอายุตอนนี้</RpcButton>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(["trial", "active", "expired"] as const).map((k) => <Link key={k} href={`/admin/subscriptions?s=${k}`}><StatCard label={SUB[k][0]} value={all.filter((x) => x.status === k).length} /></Link>)}
        <StatCard label="ใกล้หมดอายุ (≤7 วัน)" value={all.filter((x) => x.status !== "expired" && daysLeft(end(x)) <= 7).length} tone="red" hint="แจ้งเตือนต่ออายุ" />
      </div>
      <DataTable<Row> rows={all} rowKey={(r) => r.id} columns={[
        { key: "r", header: "ร้าน", cell: (r) => <Link className="font-semibold text-brand" href={`/admin/restaurants/${(r.restaurants as { id: string }).id}`}>{(r.restaurants as { name: string }).name}</Link> },
        { key: "s", header: "สถานะ", cell: (r) => <Badge tone={SUB[r.status][1]}>{SUB[r.status][0]}</Badge> },
        { key: "t", header: "ทดลอง", cell: (r) => `${dateOnly(r.trial_start)} – ${dateOnly(r.trial_end)}` },
        { key: "p", header: "เริ่มชำระ", cell: (r) => dateOnly(r.paid_start) },
        { key: "e", header: "หมดอายุ", cell: (r) => <>{dateOnly(end(r))}{r.status !== "expired" && <span className="block text-xs text-ink-muted">อีก {daysLeft(end(r))} วัน</span>}</> },
        { key: "i", header: "ชำระแล้ว", cell: (r) => baht((r.subscription_invoices as { amount: number; status: string }[]).filter((i) => i.status === "paid").reduce((a, i) => a + Number(i.amount), 0)) },
      ]} />
    </div>
  );
}
