import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { CategoryManager } from "@/features/merchant/category-manager";
export const metadata = { title: "หมวดเมนู" };
export default async function Categories() {
  const { restaurant: r } = await getMerchant({ need: "manage_menu" });
  const supabase = await createClient();
  const { data } = await supabase.from("menu_categories").select("id,name,sort_order,menu_items(count)").eq("restaurant_id", r.id).order("sort_order");
  return <div><PageHeader title="หมวดหมู่เมนู" subtitle="จัดกลุ่มเมนูให้ลูกค้าค้นหาง่าย" /><CategoryManager restaurantId={r.id} cats={(data ?? []).map((c) => ({ id: c.id, name: c.name, sort_order: c.sort_order, count: (c.menu_items as unknown as { count: number }[])[0]?.count ?? 0 }))} /></div>;
}
