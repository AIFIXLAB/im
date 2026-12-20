import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/states";
import { ReplyForm } from "@/features/support/support-forms";
import { TICKET_STATUS } from "@/features/support/support-center";
import { TicketControls } from "@/features/admin/ticket-controls";
import { ROLE_LABEL } from "@/config/brand";
import { dateTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
export const metadata = { title: "ข้อร้องเรียน" };
const CAT: Record<string, string> = { order: "ออเดอร์", payment: "ชำระเงิน", delivery: "จัดส่ง", account: "บัญชี", restaurant: "ร้านค้า", rider: "ไรเดอร์", technical: "ระบบ", other: "อื่น ๆ" };
export default async function AdminSupport({ searchParams }: { searchParams: Promise<{ status?: string; cat?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("support_tickets").select("*, support_messages(id,body,is_staff,created_at)").order("updated_at", { ascending: false }).limit(100);
  q = sp.status ? q.eq("status", sp.status) : q.in("status", ["open", "in_progress", "waiting_user"]);
  if (sp.cat) q = q.eq("category", sp.cat);
  const [{ data }, { data: admins }] = await Promise.all([q, supabase.from("admin_users").select("user_id, profiles(full_name)").eq("is_active", true)]);
  const staff = (admins ?? []).map((a) => ({ id: a.user_id, name: (a.profiles as unknown as { full_name: string })?.full_name || a.user_id.slice(0, 8) }));
  return (
    <div>
      <PageHeader title="ข้อร้องเรียนและการช่วยเหลือ" />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/support" className={cn("rounded-full border px-3 py-1.5 text-sm", !sp.status ? "border-brand bg-brand text-white" : "border-line bg-white")}>ยังไม่ปิด</Link>
        {Object.entries(TICKET_STATUS).map(([k, [l]]) => <Link key={k} href={`/admin/support?status=${k}`} className={cn("rounded-full border px-3 py-1.5 text-sm", sp.status === k ? "border-brand bg-brand text-white" : "border-line bg-white")}>{l}</Link>)}
        <span className="mx-2 border-l border-line" />
        {Object.entries(CAT).map(([k, l]) => <Link key={k} href={`/admin/support?${sp.status ? `status=${sp.status}&` : ""}cat=${k}`} className={cn("rounded-full border px-3 py-1.5 text-xs", sp.cat === k ? "border-info bg-info text-white" : "border-line bg-white")}>{l}</Link>)}
      </div>
      {!data?.length ? <EmptyState title="ไม่มีเรื่องค้าง" /> : <div className="grid gap-3 xl:grid-cols-2">{data.map((t) => (
        <Card key={t.id}><CardBody>
          <div className="flex flex-wrap items-center gap-2"><b className="flex-1">{t.ticket_no} · {t.subject}</b><Badge tone={TICKET_STATUS[t.status][1]}>{TICKET_STATUS[t.status][0]}</Badge>
            <Badge tone="blue">{ROLE_LABEL[t.role]}</Badge><Badge>{CAT[t.category]}</Badge>{t.priority !== "normal" && <Badge tone="red">{t.priority}</Badge>}</div>
          <p className="text-xs text-ink-muted">{dateTime(t.created_at)}{t.order_id && <> · <Link className="text-brand" href={`/admin/orders/${t.order_id}`}>ดูออเดอร์</Link></>}</p>
          <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">{[...t.support_messages].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((m) => (
            <div key={m.id} className={`rounded-xl p-2 text-sm ${m.is_staff ? "ml-8 bg-brand-light" : "mr-8 bg-surface"}`}><p className="whitespace-pre-wrap">{m.body}</p><p className="text-[10px] text-ink-soft">{m.is_staff ? "ทีม IM" : "ผู้แจ้ง"} · {dateTime(m.created_at)}</p></div>))}</div>
          <div className="mt-3 space-y-2"><ReplyForm ticketId={t.id} path="/admin/support" /><TicketControls id={t.id} status={t.status} priority={t.priority} assigned={t.assigned_to} staff={staff} /></div>
        </CardBody></Card>))}</div>}
    </div>
  );
}
