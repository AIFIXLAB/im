import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { RestaurantSettings } from "@/features/merchant/settings-forms";
export const metadata = { title: "ตั้งค่าร้าน" };
export default async function Settings() {
  const { ctx, restaurant: r, isOwner, perms } = await getMerchant();
  const supabase = await createClient();
  const { data: hours } = await supabase.from("restaurant_hours").select("*").eq("restaurant_id", r.id);
  return (<div className="mx-auto max-w-2xl"><PageHeader title="ตั้งค่าร้าน" />
    <RestaurantSettings r={r} userId={ctx.userId} hours={hours ?? []} canEditInfo={isOwner} canEditHours={perms.includes("manage_menu")} email={ctx.email} /></div>);
}
