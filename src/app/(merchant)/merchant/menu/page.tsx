import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { MenuManager } from "@/features/merchant/menu-manager";
export const metadata = { title: "จัดการเมนู" };
export default async function MenuPage() {
  const { ctx, restaurant: r } = await getMerchant({ need: "manage_menu" });
  const supabase = await createClient();
  const [{ data: items }, { data: cats }] = await Promise.all([
    supabase.from("menu_items").select("*, menu_options(*, menu_option_values(*))").eq("restaurant_id", r.id).order("sort_order").order("created_at"),
    supabase.from("menu_categories").select("id,name").eq("restaurant_id", r.id).order("sort_order"),
  ]);
  return (<div><PageHeader title="จัดการเมนู" subtitle={`${items?.length ?? 0} รายการ`} />
    <MenuManager restaurantId={r.id} userId={ctx.userId} items={items ?? []} categories={cats ?? []} /></div>);
}
