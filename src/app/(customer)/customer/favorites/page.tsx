import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { FavoriteButton } from "@/features/customer/favorite-button";
import { FOOD_PLACEHOLDER } from "@/features/customer/category-icons";
import { baht } from "@/lib/utils/format";
export const metadata = { title: "รายการโปรด" };
export default async function Favorites() {
  await requireRole("customer");
  const supabase = await createClient();
  const { data } = await supabase.from("customer_favorites")
    .select("id,restaurant_id,menu_item_id,restaurants(id,name,cover_url,rating_avg),menu_items(id,name,price,image_url,restaurant_id)").order("created_at", { ascending: false });
  const shops = (data ?? []).filter((f) => f.restaurants);
  const foods = (data ?? []).filter((f) => f.menu_items);
  type Shop = { id: string; name: string; cover_url: string | null; rating_avg: number };
  type Food = { id: string; name: string; price: number; image_url: string | null };
  return (
    <div className="p-4">
      <PageHeader title="รายการโปรด" />
      {!data?.length && <EmptyState icon={<Heart className="h-7 w-7" />} title="ยังไม่มีร้านหรือเมนูโปรด" description="กดรูปหัวใจที่ร้านหรือเมนูเพื่อบันทึกไว้ที่นี่" />}
      {shops.length > 0 && <h2 className="mb-2 font-semibold">ร้านโปรด</h2>}
      <div className="space-y-2">
        {shops.map((f) => { const r = f.restaurants as unknown as Shop; return (
          <div key={f.id} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-card">
            <Link href={`/customer/restaurant/${r.id}`} className="flex flex-1 items-center gap-3">
              <div className="relative h-14 w-14 rounded-xl bg-brand-light"><Image src={r.cover_url || FOOD_PLACEHOLDER} alt="" fill sizes="56px" className="object-contain p-1" /></div>
              <span className="font-medium">{r.name}</span></Link>
            <FavoriteButton target={{ restaurant_id: r.id }} initial />
          </div>); })}
      </div>
      {foods.length > 0 && <h2 className="mb-2 mt-5 font-semibold">เมนูโปรด</h2>}
      <div className="space-y-2">
        {foods.map((f) => { const m = f.menu_items as unknown as Food; return (
          <div key={f.id} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-card">
            <Link href={`/customer/food/${m.id}`} className="flex flex-1 items-center gap-3">
              <div className="relative h-14 w-14 rounded-xl bg-brand-light"><Image src={m.image_url || FOOD_PLACEHOLDER} alt="" fill sizes="56px" className="object-contain p-1" /></div>
              <span><span className="block font-medium">{m.name}</span><span className="text-sm font-bold text-brand">{baht(m.price)}</span></span></Link>
            <FavoriteButton target={{ menu_item_id: m.id }} initial />
          </div>); })}
      </div>
    </div>
  );
}
