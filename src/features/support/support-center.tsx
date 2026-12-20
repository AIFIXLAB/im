import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/states";
import { NewTicketForm, ReplyForm } from "./support-forms";
import { dateTime } from "@/lib/utils/format";
import type { Tone } from "@/features/orders/status";

export const TICKET_STATUS: Record<string, [string, Tone]> = {
  open: ["เปิด", "orange"], in_progress: ["กำลังดำเนินการ", "blue"], waiting_user: ["รอคุณตอบกลับ", "yellow"], resolved: ["แก้ไขแล้ว", "green"], closed: ["ปิด", "gray"],
};

/** Support tickets for any role (spec 6.2 O, 7.2 N, 8.2 M) */
export async function SupportCenter({ role, path, orderId }: { role: string; path: string; orderId?: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: tickets } = await supabase.from("support_tickets").select("*, support_messages(id,body,is_staff,created_at)")
    .eq("created_by", user!.id).eq("role", role).order("updated_at", { ascending: false }).limit(30);
  return (
    <div className="space-y-4">
      <NewTicketForm role={role} orderId={orderId} />
      <h2 className="pt-2 font-semibold">เรื่องที่แจ้งไว้</h2>
      {!tickets?.length ? <EmptyState title="ยังไม่มีเรื่องที่แจ้ง" /> : tickets.map((t) => (
        <details key={t.id} className="rounded-2xl bg-white p-4 shadow-card">
          <summary className="flex cursor-pointer list-none items-center gap-2">
            <span className="flex-1"><b>{t.subject}</b><span className="block text-xs text-ink-muted">{t.ticket_no} · {dateTime(t.created_at)}</span></span>
            <Badge tone={TICKET_STATUS[t.status][1]}>{TICKET_STATUS[t.status][0]}</Badge>
          </summary>
          <div className="mt-3 space-y-2">
            {[...t.support_messages].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((m) => (
              <div key={m.id} className={`max-w-[85%] rounded-2xl p-3 text-sm ${m.is_staff ? "bg-brand-light" : "ml-auto bg-surface"}`}>
                <p className="text-xs font-semibold">{m.is_staff ? "ทีม IM" : "คุณ"}</p><p className="whitespace-pre-wrap">{m.body}</p>
                <p className="mt-1 text-[10px] text-ink-soft">{dateTime(m.created_at)}</p>
              </div>
            ))}
            {t.status !== "closed" && <ReplyForm ticketId={t.id} path={path} />}
          </div>
        </details>
      ))}
    </div>
  );
}
