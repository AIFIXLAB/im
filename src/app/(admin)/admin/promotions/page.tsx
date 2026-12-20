import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { RpcButton } from "@/components/common/rpc-button";
import { baht, dateOnly } from "@/lib/utils/format";
export const metadata = { title: "โปรโมชั่นและโฆษณา" };
export default async function AdminPromotions() {
  const supabase = await createClient();
  const [{ data }, { data: ads }] = await Promise.all([
    supabase.from("promotions").select("*, restaurants(name)").order("created_at", { ascending: false }).limit(200),
    supabase.from("payment_transactions").select("amount").eq("account", "ads_revenue"),
  ]);
  type Row = NonNullable<typeof data>[number];
  const rv = "/admin/promotions";
  return (
    <div>
      <PageHeader title="โปรโมชั่นและพื้นที่โฆษณา" subtitle={`รายได้จากพื้นที่สนับสนุนรวม ${baht((ads ?? []).reduce((s, a) => s + Number(a.amount), 0))} · ร้านที่ไม่ซื้อโฆษณายังแสดงผลตามปกติ`} />
      <DataTable<Row> rows={data ?? []} rowKey={(r) => r.id} columns={[
        { key: "r", header: "ร้าน", cell: (r) => (r.restaurants as { name: string } | null)?.name ?? "IM (แพลตฟอร์ม)" },
        { key: "t", header: "แคมเปญ", cell: (r) => <><b>{r.title}</b><span className="block text-xs text-ink-muted">{r.kind}</span></> },
        { key: "s", header: "ประเภท", cell: (r) => r.is_sponsored ? <Badge tone="blue">สนับสนุน (โฆษณา)</Badge> : <Badge>โปรร้าน</Badge> },
        { key: "p", header: "ช่วงเวลา", cell: (r) => `${dateOnly(r.starts_at)} – ${r.ends_at ? dateOnly(r.ends_at) : "ไม่กำหนด"}` },
        { key: "a", header: "อนุมัติ", cell: (r) => <Badge tone={r.approval_status === "approved" ? "green" : r.approval_status === "pending" ? "yellow" : "red"}>{r.approval_status}</Badge> },
        { key: "f", header: "ค่าพื้นที่", cell: (r) => r.sponsored_fee != null ? baht(r.sponsored_fee) : "-" },
        { key: "x", header: "", cell: (r) => <div className="flex gap-1">
          {r.approval_status === "pending" && <RpcButton size="sm" fn="admin_review_promotion" args={{ p_promotion: r.id, p_decision: "approved", p_reason: "อนุมัติ" }} promptArg="p_fee" promptType="number" promptLabel="ค่าพื้นที่ที่เรียกเก็บ (บาท) — บันทึกเป็นรายได้โฆษณา" revalidate={rv}>อนุมัติ</RpcButton>}
          {r.approval_status === "pending" && <RpcButton size="sm" variant="outline" fn="admin_review_promotion" args={{ p_promotion: r.id, p_decision: "rejected", p_fee: null }} promptArg="p_reason" revalidate={rv}>ปฏิเสธ</RpcButton>}
          {r.is_active && r.approval_status === "approved" && <RpcButton size="sm" variant="ghost" fn="admin_review_promotion" args={{ p_promotion: r.id, p_decision: "disabled", p_fee: null }} promptArg="p_reason" revalidate={rv}>ปิด</RpcButton>}
        </div> },
      ]} />
    </div>
  );
}
