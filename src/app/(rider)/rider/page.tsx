import Link from "next/link";
import { Bike, Star } from "lucide-react";
import { getRider } from "@/features/rider/context";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/common/logo";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/common/states";
import { OnlineToggle } from "@/features/rider/online-toggle";
import { JobCard, type Job } from "@/features/rider/job-card";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { NotificationBell } from "@/components/navigation/notification-bell";
import { RoleSwitcher } from "@/components/navigation/role-switcher";
import { OrderStatusBadge } from "@/components/cards/order-status-badge";
import { isTestEnv } from "@/config/env";
import { baht, km } from "@/lib/utils/format";
import type { OrderStatus } from "@/types/domain";

export const metadata = { title: "ไรเดอร์" };
export default async function RiderHome() {
  const { ctx, rider } = await getRider();
  const supabase = await createClient();
  const [{ data: earn }, { data: jobs }, { data: active }, { count: unread }] = await Promise.all([
    supabase.rpc("rider_earnings"), supabase.rpc("rider_available_jobs"),
    supabase.from("orders").select("id,order_no,status,rider_fee,restaurants(name)").eq("rider_id", ctx.userId).in("status", ["RIDER_ASSIGNED", "PICKED_UP", "DELIVERING"]).maybeSingle(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null).eq("audience", "rider"),
  ]);
  const e = (earn ?? {}) as { today: number; trips_today: number; km_today: number; pending: number };
  return (
    <div className="p-4">
      <RealtimeRefresh channel={`rider-${ctx.userId}`} subs={[{ table: "notifications", filter: `user_id=eq.${ctx.userId}`, event: "INSERT" }, { table: "orders", filter: `rider_id=eq.${ctx.userId}` }]} />
      <header className="mb-4 flex items-center gap-2">
        <Logo size={36} /><span className="font-bold text-brand">ไรเดอร์</span><span className="flex-1" />
        <OnlineToggle online={rider.is_online} testEnv={isTestEnv()} />
        <NotificationBell userId={ctx.userId} initial={unread ?? 0} href="/rider/notifications" />
        <RoleSwitcher current="rider" roles={ctx.roles} isAdmin={ctx.isAdmin} name="" />
      </header>
      <Card><CardBody className="flex items-center gap-3">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-brand-light text-xl font-bold text-brand">{rider.full_name.slice(0, 1)}</div>
        <div className="flex-1"><p className="font-bold">{rider.full_name}</p><p className="flex items-center gap-1 text-sm text-ink-muted">คะแนน {Number(rider.rating_avg).toFixed(2)}<Star className="h-4 w-4 fill-warn text-warn" />· {rider.license_plate}</p></div>
      </CardBody></Card>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-white p-3 shadow-card"><p className="text-xs text-ink-muted">วันนี้</p><p className="text-lg font-bold">{baht(e.today)}</p></div>
        <div className="rounded-2xl bg-white p-3 shadow-card"><p className="text-xs text-ink-muted">งาน</p><p className="text-lg font-bold">{e.trips_today ?? 0}</p></div>
        <div className="rounded-2xl bg-white p-3 shadow-card"><p className="text-xs text-ink-muted">ระยะทาง</p><p className="text-lg font-bold">{km(e.km_today)}</p></div>
      </div>
      {active && (
        <Link href={`/rider/delivery/${active.id}`} className="mt-4 block rounded-2xl bg-brand p-4 text-white shadow-float">
          <p className="flex items-center gap-2 text-sm"><Bike className="h-4 w-4" />งานที่กำลังทำ</p>
          <div className="mt-1 flex items-center justify-between"><p className="text-lg font-bold">{(active.restaurants as unknown as { name: string })?.name} · #{active.order_no}</p><OrderStatusBadge status={active.status as OrderStatus} /></div>
          <p className="text-sm text-white/90">แตะเพื่อดูรายละเอียดและยืนยันขั้นตอน</p>
        </Link>
      )}
      <h2 className="mb-2 mt-5 font-bold">งานใหม่ใกล้คุณ</h2>
      {!rider.is_online ? <EmptyState icon={<Bike className="h-7 w-7" />} title="คุณออฟไลน์อยู่" description="เปิดออนไลน์เมื่อพร้อม ระบบจะไม่บังคับให้รับงาน" />
        : active ? <p className="rounded-xl bg-surface p-3 text-sm text-ink-muted">ทำงานปัจจุบันให้เสร็จก่อนรับงานใหม่</p>
        : !jobs?.length ? <EmptyState title="ยังไม่มีงานในรัศมีของคุณ" description="ระบบจะแจ้งเตือนเมื่อมีงานใหม่ และขยายรัศมีอัตโนมัติหากไม่มีคนรับ" />
        : <div className="space-y-3">{(jobs as Job[]).slice(0, 3).map((j) => <JobCard key={j.order_id} j={j} />)}{jobs.length > 3 && <Link href="/rider/jobs" className="block text-center text-sm text-brand">ดูงานทั้งหมด ({jobs.length})</Link>}</div>}
      {Number(e.pending) > 0 && <p className="mt-4 text-center text-sm text-ink-muted">รายได้รอโอน {baht(e.pending)}</p>}
    </div>
  );
}
