import { Check, Crown } from "lucide-react";
import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, TestBadge } from "@/components/common/states";
import { RenewButton } from "@/features/merchant/renew-button";
import { baht, dateOnly, dateTime, daysLeft } from "@/lib/utils/format";
import { isTestEnv } from "@/config/env";

export const metadata = { title: "สมาชิกร้านค้า" };
const ST: Record<string, [string, "yellow" | "blue" | "gray" | "red"]> = { trial: ["ทดลองใช้ฟรี", "yellow"], active: ["สมาชิก", "blue"], expired: ["หมดอายุ", "red"], cancelled: ["ยกเลิก", "gray"] };

export default async function Subscription() {
  const { restaurant: r, subscription: s, isOwner } = await getMerchant({ allowUnapproved: true });
  const supabase = await createClient();
  const { data: invoices } = await supabase.from("subscription_invoices").select("*").eq("restaurant_id", r.id).order("created_at", { ascending: false });
  const end = s?.status === "trial" ? s.trial_end : s?.current_period_end;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="สมาชิกร้านค้า" />
      {!s ? <EmptyState title="ยังไม่มีสมาชิก" description="ช่วงทดลองใช้ฟรี 30 วันจะเริ่มเมื่อร้านผ่านการอนุมัติ" /> : (
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-r from-brand to-brand-secondary p-5 text-white">
            <div className="flex items-center gap-2"><Crown className="h-6 w-6" /><span className="text-lg font-bold">IM Merchant</span><Badge tone={ST[s.status][1]} className="ml-auto">{ST[s.status][0]}</Badge></div>
            <p className="mt-3 text-3xl font-bold">{baht(s.monthly_fee)}<span className="text-base font-normal">/เดือน</span></p>
            <p className="text-sm text-white/90">{s.status === "expired" ? "หมดอายุแล้ว" : `ใช้งานได้ถึง ${dateOnly(end)} (อีก ${daysLeft(end)} วัน)`}</p>
          </div>
          <CardBody className="space-y-3">
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-ink-muted">เริ่มทดลอง</dt><dd>{dateOnly(s.trial_start)}</dd>
              <dt className="text-ink-muted">หมดทดลอง</dt><dd>{dateOnly(s.trial_end)}</dd>
              <dt className="text-ink-muted">เริ่มสมาชิก</dt><dd>{dateOnly(s.paid_start)}</dd>
              <dt className="text-ink-muted">หมดอายุ</dt><dd>{dateOnly(s.current_period_end ?? s.trial_end)}</dd>
            </dl>
            <ul className="space-y-1 text-sm">{["ไม่มี GP จากยอดขายอาหาร", "รับออเดอร์ไม่จำกัด", "รายงานยอดขาย โปรโมชั่น คูปอง", "จัดการพนักงานและสิทธิ์"].map((t) => <li key={t} className="flex gap-2"><Check className="h-4 w-4 text-success" />{t}</li>)}</ul>
            <p className="rounded-xl bg-surface p-3 text-xs text-ink-muted">หากไม่ต่อสมาชิก ร้านจะถูกปิดชั่วคราวและไม่รับออเดอร์ใหม่ แต่ข้อมูลร้าน เมนู รีวิว และประวัติยังอยู่ครบ กลับมาชำระเมื่อไหร่ก็เปิดร้านได้ทันที (การชำระล่วงหน้าจะต่อจากวันหมดอายุเดิม ไม่เสียวัน)</p>
            {isOwner ? <RenewButton restaurantId={r.id} fee={Number(s.monthly_fee)} testEnv={isTestEnv()} /> : <p className="text-sm text-ink-muted">เฉพาะเจ้าของร้านเท่านั้นที่ต่ออายุได้</p>}
          </CardBody>
        </Card>
      )}
      <Card><CardHeader title="ประวัติชำระเงิน" /><CardBody>
        {!invoices?.length ? <p className="text-sm text-ink-muted">ยังไม่มีรายการ</p> : (
          <ul className="divide-y divide-line text-sm">{invoices.map((i) => (
            <li key={i.id} className="flex items-center gap-2 py-2.5"><span className="flex-1">{dateOnly(i.period_start)} – {dateOnly(i.period_end)}<span className="block text-xs text-ink-muted">{dateTime(i.created_at)}</span></span>
              {i.is_test && <TestBadge />}<Badge tone={i.status === "paid" ? "green" : i.status === "failed" ? "red" : "yellow"}>{{ paid: "ชำระแล้ว", failed: "ไม่สำเร็จ", pending: "รอชำระ", refunded: "คืนเงิน" }[i.status as string]}</Badge><b>{baht(i.amount)}</b></li>))}</ul>
        )}
      </CardBody></Card>
    </div>
  );
}
