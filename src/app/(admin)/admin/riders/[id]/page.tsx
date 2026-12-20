import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatCard } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RpcButton } from "@/components/common/rpc-button";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { MiniMap } from "@/components/maps/mini-map";
import { VER, VEHICLE } from "@/features/admin/labels";
import { baht, dateTime } from "@/lib/utils/format";
import type { OrderStatus } from "@/types/domain";

export default async function RiderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: r } = await supabase.from("riders").select("*").eq("user_id", id).maybeSingle();
  if (!r) notFound();
  const [{ data: docs }, { data: loc }, { data: orders }, { data: recs }, { data: tickets }] = await Promise.all([
    supabase.from("rider_documents").select("*").eq("rider_id", id).order("uploaded_at", { ascending: false }),
    supabase.from("rider_locations").select("*").eq("rider_id", id).maybeSingle(),
    supabase.from("orders").select("id,order_no,status,rider_fee,assigned_at,pickup_lat,pickup_lng,delivery_lat,delivery_lng").eq("rider_id", id).order("assigned_at", { ascending: false }).limit(15),
    supabase.from("delivery_records").select("rider_fee,wait_compensation,cancel_compensation,payout_status").eq("rider_id", id),
    supabase.from("support_tickets").select("id,ticket_no,subject,status").eq("created_by", id).order("created_at", { ascending: false }).limit(5),
  ]);
  const signed = await Promise.all((docs ?? []).map(async (d) => ({ ...d, url: (await supabase.storage.from("documents").createSignedUrl(d.storage_path, 300)).data?.signedUrl })));
  const sum = (f: (x: NonNullable<typeof recs>[number]) => boolean) => (recs ?? []).filter(f).reduce((s, x) => s + Number(x.rider_fee) + Number(x.wait_compensation) + Number(x.cancel_compensation), 0);
  const current = orders?.find((o) => ["RIDER_ASSIGNED", "PICKED_UP", "DELIVERING"].includes(o.status));
  const rv = `/admin/riders/${id}`;
  return (
    <div className="space-y-4">
      <PageHeader title={r.full_name} subtitle={`${VEHICLE[r.vehicle]} · ${r.license_plate ?? "-"} · ${r.phone}`} back="/admin/riders"
        action={<div className="flex gap-2"><Badge tone={VER[r.verification_status][1]}>{VER[r.verification_status][0]}</Badge>{r.is_suspended ? <Badge tone="red">ระงับ</Badge> : <Badge tone={r.is_online ? "green" : "gray"}>{r.is_online ? "ออนไลน์" : "ออฟไลน์"}</Badge>}</div>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="งานทั้งหมด" value={orders?.length ?? 0} /><StatCard label="รายได้รวม" value={baht(sum(() => true))} tone="green" />
        <StatCard label="รอจ่าย" value={baht(sum((x) => x.payout_status === "pending"))} tone="purple" /><StatCard label="คะแนน" value={Number(r.rating_avg).toFixed(2)} tone="blue" hint={`${r.rating_count} รีวิว`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="ตำแหน่ง (เฉพาะที่ได้รับอนุญาต: ขณะออนไลน์/ทำงาน)" /><CardBody>
          {loc && current ? <MiniMap from={{ lat: current.pickup_lat, lng: current.pickup_lng }} to={{ lat: current.delivery_lat, lng: current.delivery_lng }} rider={loc} />
            : <p className="text-sm text-ink-muted">{loc ? `ล่าสุด ${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)} · ${dateTime(loc.updated_at)}${loc.is_simulated ? " (จำลอง)" : ""}` : "ไม่มีข้อมูลตำแหน่ง"}</p>}
          {current && <p className="mt-2 text-sm">งานปัจจุบัน: <Link href={`/admin/orders/${current.id}`} className="text-brand">#{current.order_no}</Link></p>}
        </CardBody></Card>
        <Card><CardHeader title="การดำเนินการ" /><CardBody className="flex flex-col gap-2">
          {r.verification_status !== "approved" && <>
            <RpcButton fn="admin_review_rider" args={{ p_rider: id, p_decision: "approved", p_note: null }} variant="success" confirm="ยืนยันตรวจสอบเอกสารครบถ้วนแล้ว?" revalidate={rv}>อนุมัติไรเดอร์</RpcButton>
            <RpcButton fn="admin_review_rider" args={{ p_rider: id, p_decision: "needs_revision" }} promptArg="p_note" promptLabel="เอกสารที่ขาด" variant="outline" revalidate={rv}>เอกสารไม่ครบ</RpcButton>
            <RpcButton fn="admin_review_rider" args={{ p_rider: id, p_decision: "rejected" }} promptArg="p_note" variant="danger" revalidate={rv}>ไม่ผ่าน</RpcButton>
          </>}
          {r.verification_status === "approved" && (r.is_suspended
            ? <RpcButton fn="admin_set_rider_suspended" args={{ p_rider: id, p_suspended: false }} promptArg="p_reason" variant="success" revalidate={rv}>เปิดบัญชี</RpcButton>
            : <RpcButton fn="admin_set_rider_suspended" args={{ p_rider: id, p_suspended: true }} promptArg="p_reason" promptLabel="เหตุผลที่ระงับ" variant="danger" revalidate={rv}>ระงับบัญชี</RpcButton>)}
          <RpcButton fn="admin_mark_rider_payout_paid" args={{ p_rider: id }} promptArg="p_reason" promptLabel="อ้างอิงการโอน" variant="outline" disabled={!sum((x) => x.payout_status === "pending")} revalidate={rv}>บันทึกว่าโอนค่ารอบแล้ว</RpcButton>
          <p className="text-xs text-ink-muted">บัญชีรับเงิน: {r.payout_bank} {r.payout_account_name} ••••{r.payout_account_last4}</p>
        </CardBody></Card>
      </div>
      <Card><CardHeader title="เอกสาร" /><CardBody><ul className="grid gap-2 md:grid-cols-2">{signed.map((d) => (
        <li key={d.id} className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm"><span className="flex-1"><b>{d.doc_type}</b><span className="block text-xs text-ink-muted">{dateTime(d.uploaded_at)}</span></span>
          {d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-brand">เปิดดู</a>}</li>))}{!signed.length && <li className="text-sm text-ink-muted">ยังไม่มีเอกสาร</li>}</ul></CardBody></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="ประวัติส่งอาหาร" /><CardBody><ul className="text-sm">{(orders ?? []).map((o) => <li key={o.id} className="flex items-center gap-2 border-t border-line py-1.5">
          <Link href={`/admin/orders/${o.id}`} className="flex-1 text-brand">#{o.order_no}</Link><OrderStatusBadge status={o.status as OrderStatus} />{baht(o.rider_fee)}</li>)}</ul></CardBody></Card>
        <Card><CardHeader title="ปัญหา/เรื่องร้องเรียนจากไรเดอร์" /><CardBody><ul className="text-sm">{(tickets ?? []).map((t) => <li key={t.id} className="border-t border-line py-1.5"><Link href="/admin/support" className="text-brand">{t.ticket_no}</Link> {t.subject} · {t.status}</li>)}{!tickets?.length && <li className="text-ink-muted">ไม่มี</li>}</ul></CardBody></Card>
      </div>
    </div>
  );
}
