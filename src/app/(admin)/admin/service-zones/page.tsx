import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { ZoneManager } from "@/features/admin/zone-manager";
export const metadata = { title: "พื้นที่บริการ" };
export default async function Zones() {
  const supabase = await createClient();
  const [{ data: zones }, { data: rests }, { data: riders }, { data: settings }] = await Promise.all([
    supabase.from("service_zones").select("*").order("created_at"),
    supabase.from("restaurants").select("zone_id,status"),
    supabase.from("riders").select("zone_id,is_online,verification_status"),
    supabase.from("system_settings").select("key,value").in("key", ["rider_min_fee", "max_delivery_km"]),
  ]);
  const stats = Object.fromEntries((zones ?? []).map((z) => [z.id, {
    restaurants: (rests ?? []).filter((r) => r.zone_id === z.id).length, open: (rests ?? []).filter((r) => r.zone_id === z.id && r.status === "open").length,
    riders: (riders ?? []).filter((r) => r.zone_id === z.id && r.verification_status === "approved").length, online: (riders ?? []).filter((r) => r.zone_id === z.id && r.is_online).length,
  }]));
  const g = (k: string) => settings?.find((s) => s.key === k)?.value as number | null;
  return (<div><PageHeader title="พื้นที่ให้บริการ" subtitle="เริ่มต้น: บางแค กรุงเทพฯ รัศมีประมาณ 5 กม. — ต้องกำหนดพิกัดศูนย์กลางจริงก่อนเปิดใช้งาน" />
    <ZoneManager zones={zones ?? []} stats={stats} globalMinFee={g("rider_min_fee")} globalMaxKm={g("max_delivery_km")} /></div>);
}
