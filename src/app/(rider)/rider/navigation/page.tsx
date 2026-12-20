import { redirect } from "next/navigation";
import { getRider } from "@/features/rider/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
export default async function NavigationPage() {
  const { ctx } = await getRider();
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select("id").eq("rider_id", ctx.userId).in("status", ["RIDER_ASSIGNED", "PICKED_UP", "DELIVERING"]).maybeSingle();
  if (data) redirect(`/rider/delivery/${data.id}`);
  return <div className="p-4"><PageHeader title="นำทาง" back="/rider" /><EmptyState title="ยังไม่มีงานที่กำลังทำ" description="เมื่อรับงาน เส้นทางไปร้านและลูกค้าจะแสดงที่นี่" /></div>;
}
