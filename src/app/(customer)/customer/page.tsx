import Image from "next/image";
import Link from "next/link";
import { ChevronRight, MapPin, Search } from "lucide-react";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { getDefaultAddress, getFeed, LABEL_TH } from "@/features/customer/queries";
import { CATEGORY_IMAGE, FOOD_PLACEHOLDER } from "@/features/customer/category-icons";
import { RestaurantCard, type FeedRestaurant } from "@/components/cards/restaurant-card";
import { Logo } from "@/components/common/logo";
import { EmptyState } from "@/components/common/states";
import { NotificationBell } from "@/components/navigation/notification-bell";
import { CartButton } from "@/components/navigation/cart-button";
import { RoleSwitcher } from "@/components/navigation/role-switcher";
import { baht } from "@/lib/utils/format";

export const metadata = { title: "หน้าแรก" };

function Section({ title, href, items, horizontal }: { title: string; href?: string; items: FeedRestaurant[]; horizontal?: boolean }) {
  if (!items.length) return null;
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center justify-between px-4">
        <h2 className="text-lg font-bold">{title}</h2>
        {href && <Link href={href} className="flex items-center text-sm text-brand">ดูทั้งหมด<ChevronRight className="h-4 w-4" /></Link>}
      </div>
      {horizontal
        ? <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">{items.map((r) => <RestaurantCard key={r.id} r={r} compact />)}</div>
        : <div className="space-y-3 px-4">{items.map((r) => <RestaurantCard key={r.id} r={r} />)}</div>}
    </section>
  );
}

export default async function CustomerHome() {
  const ctx = await requireRole("customer");
  const supabase = await createClient();
  const address = await getDefaultAddress(ctx.userId);
  const [feed, { data: cats }, { count: unread }, { data: topItems }] = await Promise.all([
    getFeed({ lat: address?.lat, lng: address?.lng }),
    supabase.from("food_categories").select("id,slug,name_th").eq("is_active", true).order("sort_order"),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase.from("menu_items").select("id,name,price,image_url,restaurant_id,restaurants!inner(name,verification_status)")
      .eq("is_available", true).eq("restaurants.verification_status", "approved").order("sold_count", { ascending: false }).limit(8),
  ]);
  const deliverable = feed.filter((r) => r.deliverable);
  const open = deliverable.filter((r) => r.is_open_now);
  const sponsored = deliverable.filter((r) => r.is_sponsored);
  const promo = deliverable.filter((r) => r.has_promo);
  const popular = [...deliverable].sort((a, b) => b.rating_count - a.rating_count).slice(0, 6);
  const recommended = [...open].sort((a, b) => Number(b.rating_avg) - Number(a.rating_avg)).slice(0, 6);

  return (
    <div>
      <header className="bg-gradient-to-b from-brand-light to-surface px-4 pb-4 pt-4">
        <div className="flex items-center gap-2">
          <Logo size={40} />
          <Link href="/customer/addresses" className="min-w-0 flex-1">
            <p className="text-xs text-ink-muted">จัดส่งไป</p>
            <p className="flex items-center gap-1 truncate font-semibold"><MapPin className="h-4 w-4 shrink-0 text-brand" />
              {address ? `${LABEL_TH[address.label] ?? ""} ${address.address_line}` : "เพิ่มที่อยู่จัดส่ง"}<ChevronRight className="h-4 w-4 shrink-0" /></p>
          </Link>
          <NotificationBell userId={ctx.userId} initial={unread ?? 0} href="/customer/notifications" />
          <CartButton />
          <RoleSwitcher current="customer" roles={ctx.roles} isAdmin={ctx.isAdmin} name={ctx.profile.full_name} />
        </div>
        <Link href="/customer/explore" className="mt-3 flex h-12 items-center gap-2 rounded-xl border border-line bg-white px-4 text-ink-soft shadow-card">
          <Search className="h-5 w-5" />ค้นหาร้านหรือเมนูอาหาร
        </Link>
      </header>

      {!address && (
        <div className="mx-4 rounded-2xl bg-brand p-4 text-white">
          <p className="font-semibold">เพิ่มที่อยู่จัดส่งก่อนสั่งอาหาร</p>
          <p className="text-sm text-white/85">เพื่อแสดงร้านที่ส่งถึงคุณและค่าส่งที่ถูกต้อง</p>
          <Link href="/customer/addresses?new=1" className="mt-3 inline-block rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand">เพิ่มที่อยู่</Link>
        </div>
      )}

      {promo[0] && (
        <Link href={`/customer/restaurant/${promo[0].id}`} className="relative mx-4 flex h-32 items-center overflow-hidden rounded-2xl bg-gradient-to-r from-brand to-brand-secondary p-4 text-white shadow-float">
          <div className="relative z-10 max-w-[60%]"><p className="text-sm opacity-90">{promo[0].name}</p><p className="text-xl font-bold leading-tight">{promo[0].promo_title}</p></div>
          <Image src={promo[0].cover_url || FOOD_PLACEHOLDER} alt="" width={150} height={120} className="absolute -right-2 bottom-0 object-contain" />
        </Link>
      )}

      <section className="mt-5">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
          {(cats ?? []).map((c) => (
            <Link key={c.id} href={`/customer/explore?category=${c.id}`} className="flex w-[72px] shrink-0 flex-col items-center gap-1 rounded-2xl bg-white p-2 text-center text-[12px] shadow-card">
              <Image src={CATEGORY_IMAGE[c.slug] ?? FOOD_PLACEHOLDER} alt="" width={44} height={44} className="h-11 w-11 object-contain" />
              <span className="line-clamp-1">{c.name_th.replace("อาหาร", "") || c.name_th}</span>
            </Link>
          ))}
        </div>
      </section>

      {feed.length === 0 ? (
        <div className="p-4"><EmptyState title="ยังไม่มีร้านในพื้นที่ของคุณ" description="IM กำลังขยายพื้นที่ให้บริการ เริ่มต้นที่บางแค กรุงเทพฯ" /></div>
      ) : (
        <>
          <Section title="ร้านสนับสนุน" items={sponsored} horizontal />
          <Section title="ร้านใกล้คุณ" href="/customer/explore?sort=distance" items={deliverable.slice(0, 5)} />
          <Section title="ร้านแนะนำ" items={recommended} horizontal />
          <Section title="ร้านเปิดอยู่" href="/customer/explore?open=1" items={open.slice(0, 5)} />
          <Section title="ร้านที่มีโปรโมชั่น" href="/customer/explore?promo=1" items={promo} horizontal />
          <Section title="ร้านยอดนิยม" href="/customer/explore?sort=popular" items={popular} />
          {!!topItems?.length && (
            <section className="mt-6">
              <h2 className="mb-2 px-4 text-lg font-bold">เมนูแนะนำ</h2>
              <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
                {topItems.map((m) => (
                  <Link key={m.id} href={`/customer/food/${m.id}`} className="w-36 shrink-0 rounded-2xl border border-line bg-white p-2 shadow-card">
                    <div className="relative h-24 rounded-xl bg-brand-light"><Image src={m.image_url || FOOD_PLACEHOLDER} alt={m.name} fill sizes="144px" className="object-contain p-1" /></div>
                    <p className="mt-1.5 line-clamp-1 text-sm font-medium">{m.name}</p>
                    <p className="text-sm font-bold text-brand">{baht(m.price)}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
