import { getRider } from "@/features/rider/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { JobCard, type Job } from "@/features/rider/job-card";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { redirect } from "next/navigation";
export const metadata = { title: "งานที่เปิดรับ" };
export default async function Jobs() {
  const { ctx, rider } = await getRider();
  const supabase = await createClient();
  const { data: active } = await supabase.from("orders").select("id").eq("rider_id", ctx.userId).in("status", ["RIDER_ASSIGNED", "PICKED_UP", "DELIVERING"]).maybeSingle();
  if (active) redirect(`/rider/delivery/${active.id}`);
  const { data: jobs } = await supabase.rpc("rider_available_jobs");
  return (
    <div className="p-4">
      <RealtimeRefresh channel={`rider-jobs-${ctx.userId}`} subs={[{ table: "notifications", filter: `user_id=eq.${ctx.userId}`, event: "INSERT" }]} />
      <PageHeader title="งานที่เปิดรับ" subtitle="ใครกดรับก่อนได้งานก่อน · รัศมีขยายอัตโนมัติเมื่อไม่มีผู้รับ" />
      {!rider.is_online ? <EmptyState title="คุณออฟไลน์อยู่" description="กลับไปหน้าแรกเพื่อเปิดออนไลน์" />
        : !jobs?.length ? <EmptyState title="ยังไม่มีงานในรัศมีของคุณ" />
        : <div className="space-y-3">{(jobs as Job[]).map((j) => <JobCard key={j.order_id} j={j} />)}</div>}
    </div>
  );
}
