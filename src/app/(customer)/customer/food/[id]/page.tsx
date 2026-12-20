import Image from "next/image";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { FOOD_PLACEHOLDER } from "@/features/customer/category-icons";
import { FoodPicker } from "@/features/customer/food-picker";
import { FavoriteButton } from "@/features/customer/favorite-button";
import { BackButton } from "@/components/common/back-button";
import type { MenuOption } from "@/types/domain";

export default async function FoodPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("customer");
  const supabase = await createClient();
  const { data: item } = await supabase.from("menu_items")
    .select("*, restaurants(id,name,status), menu_options(*, menu_option_values(*))").eq("id", id).maybeSingle();
  if (!item) notFound();
  const [{ data: canOrder }, { data: fav }] = await Promise.all([
    supabase.rpc("restaurant_can_accept_orders", { p_restaurant: item.restaurant_id }),
    supabase.from("customer_favorites").select("id").eq("menu_item_id", id).maybeSingle(),
  ]);
  const options = ((item.menu_options ?? []) as MenuOption[]).sort((a, b) => a.sort_order - b.sort_order)
    .map((o) => ({ ...o, menu_option_values: o.menu_option_values.filter((v) => v.is_available).sort((a, b) => a.sort_order - b.sort_order) }));
  const soldOut = !item.is_available || (item.track_stock && (item.stock_qty ?? 0) <= 0);
  return (
    <div className="pb-40">
      <div className="relative h-64 bg-gradient-to-br from-brand-light to-[#FFE0CC]">
        <Image src={item.image_url || FOOD_PLACEHOLDER} alt={item.name} fill sizes="640px" className="object-contain p-6" priority />
        <div className="absolute inset-x-4 top-4 flex justify-between"><BackButton href={`/customer/restaurant/${item.restaurant_id}`} /><FavoriteButton target={{ menu_item_id: id }} initial={Boolean(fav)} /></div>
      </div>
      <div className="px-4 pt-4">
        <p className="text-sm text-ink-muted">{item.restaurants?.name}</p>
        <h1 className="text-2xl font-bold">{item.name}</h1>
        {item.description && <p className="mt-1 text-ink-muted">{item.description}</p>}
        <FoodPicker
          restaurant={{ id: item.restaurant_id, name: item.restaurants?.name ?? "" }}
          item={{ id: item.id, name: item.name, price: Number(item.price), image_url: item.image_url }}
          options={options} disabled={soldOut || !canOrder} disabledReason={soldOut ? "เมนูนี้หมดชั่วคราว" : "ร้านปิดอยู่"} />
      </div>
    </div>
  );
}
