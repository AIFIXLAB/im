import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RpcButton } from "@/components/common/rpc-button";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { RST, VER } from "@/features/admin/labels";
import { baht, dateOnly, dateTime } from "@/lib/utils/format";
import type { OrderStatus } from "@/types/domain";

export default async function RestaurantDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: r } = await supabase.from("restaurants").select("*").eq("id", id).maybeSingle();
  if (!r) notFound();
  const [{ data: docs }, { data: sub }, { data: inv }, { data: orders }, { data: reviews }, { data: owner }, { data: cats }] = await Promise.all([
    supabase.from("restaurant_documents").select("*").eq("restaurant_id", id).order("uploaded_at", { ascending: false }),
    supabase.from("subscriptions").select("*").eq("restaurant_id", id).maybeSingle(),
    supabase.from("subscription_invoices").select("*").eq("restaurant_id", id).order("created_at", { ascending: false }).limit(12),
    supabase.from("orders").select("id,order_no,status,total_amount,placed_at").eq("restaurant_id", id).order("placed_at", { ascending: false }).limit(10),
    supabase.from("reviews").select("id,restaurant_rating,comment,is_hidden,created_at").eq("restaurant_id", id).order("created_at", { ascending: false }).limit(5),
    supabase.from("profiles").select("full_name,email,phone").eq("id", r.owner_id).maybeSingle(),
    supabase.from("food_categories").select("id,name_th"),
  ]);
  // Private documents: short-lived signed URLs, generated per admin view
  const signed = await Promise.all((docs ?? []).map(async (d) => ({ ...d, url: (await supabase.storage.from("documents").createSignedUrl(d.storage_path, 300)).data?.signedUrl })));
  const rv = `/admin/restaurants/${id}`;
  return (
    <div className="space-y-4">
      <PageHeader title={r.name} subtitle={r.address_line} back="/admin/restaurants" action={<div className="flex gap-2"><Badge tone={VER[r.verification_status][1]}>{VER[r.verification_status][0]}</Badge><Badge tone={RST[r.status][1]}>{RST[r.status][0]}</Badge></div>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="ข้อมูลร้าน" /><CardBody className="grid grid-cols-2 gap-2 text-sm">
          <span className="text-ink-muted">เจ้าของ</span><span>{r.owner_name} ({owner?.email})</span>
          <span className="text-ink-muted">โทร</span><span>{r.phone}</span><span className="text-ink-muted">อีเมลร้าน</span><span>{r.email}</span>
          <span className="text-ink-muted">พิกัด</span><a className="text-brand" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${r.lat},${r.lng}`}>{r.lat}, {r.lng} <ExternalLink className="inline h-3 w-3" /></a>
          <span className="text-ink-muted">ประเภท</span><span>{(cats ?? []).filter((c) => r.category_ids.includes(c.id)).map((c) => c.name_th).join(", ") || "-"}</span>
          <span className="text-ink-muted">ส่งข้อมูล</span><span>{dateTime(r.submitted_at)} {r.submitted_at && <span className="text-xs text-ink-muted">(SLA 15 วัน: ภายใน {dateOnly(new Date(new Date(r.submitted_at).getTime() + 15 * 86400000))})</span>}</span>
          <span className="text-ink-muted">หมายเหตุตรวจสอบ</span><span>{r.verification_note ?? "-"}</span>
        </CardBody></Card>
        <Card><CardHeader title="การดำเนินการ" subtitle="ทุกการกระทำบันทึกใน Audit Log" /><CardBody className="flex flex-col gap-2">
          {r.verification_status !== "approved" && <>
            <RpcButton fn="admin_review_restaurant" args={{ p_restaurant: id, p_decision: "approved", p_note: null }} confirm="ยืนยันว่าตรวจสอบเอกสารและที่ตั้งจริงแล้ว? ระบบจะเริ่มนับทดลองใช้ฟรีทันที" variant="success" success="อนุมัติร้านแล้ว" revalidate={rv}>อนุมัติร้าน</RpcButton>
            <RpcButton fn="admin_review_restaurant" args={{ p_restaurant: id, p_decision: "needs_revision" }} promptArg="p_note" promptLabel="สิ่งที่ต้องแก้ไข" variant="outline" revalidate={rv}>ขอเอกสารเพิ่ม/แก้ไข</RpcButton>
            <RpcButton fn="admin_review_restaurant" args={{ p_restaurant: id, p_decision: "rejected" }} promptArg="p_note" promptLabel="เหตุผลที่ไม่อนุมัติ" variant="danger" revalidate={rv}>ไม่อนุมัติ</RpcButton>
          </>}
          {r.verification_status === "approved" && <>
            {r.status !== "open" && r.status !== "suspended" && <RpcButton fn="admin_set_restaurant_status" args={{ p_restaurant: id, p_status: "open" }} promptArg="p_reason" variant="success" revalidate={rv}>เปิดร้าน</RpcButton>}
            {r.status === "open" && <RpcButton fn="admin_set_restaurant_status" args={{ p_restaurant: id, p_status: "closed" }} promptArg="p_reason" variant="outline" revalidate={rv}>ปิดร้าน</RpcButton>}
            {r.status !== "suspended" ? <RpcButton fn="admin_set_restaurant_status" args={{ p_restaurant: id, p_status: "suspended" }} promptArg="p_reason" promptLabel="เหตุผลที่ระงับ" variant="danger" revalidate={rv}>ระงับร้าน</RpcButton>
              : <RpcButton fn="admin_set_restaurant_status" args={{ p_restaurant: id, p_status: "closed" }} promptArg="p_reason" promptLabel="เหตุผลที่ยกเลิกการระงับ" variant="outline" revalidate={rv}>ยกเลิกการระงับ</RpcButton>}
          </>}
        </CardBody></Card>
      </div>
      <Card><CardHeader title="เอกสาร" subtitle="ลิงก์ชั่วคราว 5 นาที (Private Storage)" /><CardBody>
        {!signed.length ? <p className="text-sm text-ink-muted">ยังไม่มีเอกสาร</p> : <ul className="grid gap-2 md:grid-cols-2">{signed.map((d) => (
          <li key={d.id} className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm"><span className="flex-1"><b>{d.doc_type}</b><span className="block text-xs text-ink-muted">{dateTime(d.uploaded_at)}</span></span>
            <Badge tone={VER[d.status][1]}>{VER[d.status][0]}</Badge>{d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-brand">เปิดดู</a>}</li>))}</ul>}
      </CardBody></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="ประวัติสมาชิก" subtitle={sub ? `${sub.status} · ทดลอง ${dateOnly(sub.trial_start)}–${dateOnly(sub.trial_end)} · ถึง ${dateOnly(sub.current_period_end)}` : "ยังไม่มี"} /><CardBody>
          <ul className="text-sm">{(inv ?? []).map((i) => <li key={i.id} className="flex justify-between border-t border-line py-1.5"><span>{dateOnly(i.period_start)}–{dateOnly(i.period_end)} {i.is_test && "(TEST)"}</span><span>{i.status} · {baht(i.amount)}</span></li>)}</ul>
        </CardBody></Card>
        <Card><CardHeader title="ออเดอร์ล่าสุด" /><CardBody>
          <ul className="text-sm">{(orders ?? []).map((o) => <li key={o.id} className="flex items-center gap-2 border-t border-line py-1.5"><Link href={`/admin/orders/${o.id}`} className="flex-1 text-brand">#{o.order_no}</Link><OrderStatusBadge status={o.status as OrderStatus} /><span>{baht(o.total_amount)}</span></li>)}</ul>
        </CardBody></Card>
      </div>
      <Card><CardHeader title="รีวิวล่าสุด" action={<Link href={`/admin/reviews?restaurant=${id}`} className="text-sm text-brand">ทั้งหมด</Link>} /><CardBody>
        <ul className="text-sm">{(reviews ?? []).map((v) => <li key={v.id} className="border-t border-line py-1.5">{"★".repeat(v.restaurant_rating)} {v.comment} {v.is_hidden && <Badge tone="gray">ซ่อน</Badge>}</li>)}</ul>
      </CardBody></Card>
    </div>
  );
}
