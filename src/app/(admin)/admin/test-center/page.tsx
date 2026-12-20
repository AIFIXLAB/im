import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/states";
import { TestCenter } from "@/features/admin/test-center";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { isTestEnv } from "@/config/env";
import { dateTime } from "@/lib/utils/format";
import { ACTIVE_STATUSES } from "@/features/orders/status";

export const metadata = { title: "IM Test Control Center" };
export default async function TestCenterPage({ searchParams }: { searchParams: Promise<{ log?: string }> }) {
  const { log } = await searchParams;
  const supabase = await createClient();
  const { data: testMode } = await supabase.rpc("is_test_mode");
  if (!isTestEnv() || !testMode) {
    return <div><PageHeader title="IM Test Control Center" /><EmptyState title="ปิดใช้งานใน Production" description="Test Control Center และปุ่ม Reset ใช้ได้เฉพาะ Test/Development Environment เท่านั้น" /></div>;
  }
  const [{ data: orders }, { data: riders }, { data: rests }, { data: customers }, { data: events }] = await Promise.all([
    supabase.from("orders").select("id,order_no,status,rider_id,restaurants(name)").in("status", [...ACTIVE_STATUSES]).order("placed_at", { ascending: false }).limit(50),
    supabase.from("riders").select("user_id,full_name,is_online,verification_status").eq("verification_status", "approved").order("full_name"),
    supabase.from("restaurants").select("id,name,status,subscriptions(status)").eq("verification_status", "approved").order("name"),
    supabase.from("customer_addresses").select("user_id, profiles(full_name,email)").eq("is_default", true).limit(50),
    log === "error"
      ? supabase.from("event_logs").select("*").eq("level", "error").order("created_at", { ascending: false }).limit(60)
      : supabase.from("event_logs").select("*").order("created_at", { ascending: false }).limit(60),
  ]);
  const eventsList = events;
  return (
    <div className="space-y-4">
      <RealtimeRefresh channel="admin-test-center" subs={[{ table: "orders" }]} />
      <PageHeader title="IM Test Control Center" subtitle="จำลองการใช้งานครบวงจรด้วยข้อมูลทดสอบ — ไม่มีเงินจริง" action={<Badge tone="yellow">TEST ENVIRONMENT</Badge>} />
      <TestCenter
        orders={(orders ?? []).map((o) => ({ id: o.id, label: `#${o.order_no} · ${(o.restaurants as unknown as { name: string }).name} · ${o.status}`, status: o.status, rider: o.rider_id }))}
        riders={(riders ?? []).map((r) => ({ id: r.user_id, name: r.full_name, online: r.is_online }))}
        restaurants={(rests ?? []).map((r) => ({ id: r.id, name: r.name, status: r.status, sub: (r.subscriptions as unknown as { status: string } | null)?.status ?? "-" }))}
        customers={(customers ?? []).map((c) => ({ id: c.user_id, name: (c.profiles as unknown as { full_name: string; email: string })?.full_name || (c.profiles as unknown as { email: string })?.email }))} />
      <Card><CardHeader title={log === "error" ? "Error Logs" : "Event Logs"} action={<a className="text-sm text-brand" href={log === "error" ? "/admin/test-center" : "/admin/test-center?log=error"}>{log === "error" ? "ดู Event ทั้งหมด" : "ดูเฉพาะ Error"}</a>} />
        <CardBody><div className="max-h-96 overflow-y-auto"><table className="w-full text-xs"><tbody className="divide-y divide-line">
          {(eventsList ?? []).map((e) => <tr key={e.id}><td className="w-36 py-1.5 text-ink-muted">{dateTime(e.created_at)}</td><td><Badge tone={e.level === "error" ? "red" : e.level === "warn" ? "yellow" : "gray"}>{e.level}</Badge></td>
            <td className="font-semibold">{e.event}</td><td className="max-w-md truncate font-mono text-ink-muted">{e.payload ? JSON.stringify(e.payload) : ""}</td></tr>)}
        </tbody></table>{!eventsList?.length && <p className="text-sm text-ink-muted">ยังไม่มีบันทึก</p>}</div></CardBody></Card>
    </div>
  );
}
