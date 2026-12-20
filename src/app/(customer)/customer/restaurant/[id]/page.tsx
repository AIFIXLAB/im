import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, MapPin, Megaphone, Phone, Star, Tag } from "lucide-react";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { getDefaultAddress, getFeed } from "@/features/customer/queries";
import { FavoriteButton } from "@/features/customer/favorite-button";
import { FOOD_PLACEHOLDER } from "@/features/customer/category-icons";
import { BackButton } from "@/components/common/back-button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/states";
import { CartBar } from "@/features/customer/cart-bar";
import { baht, dateOnly, km } from "@/lib/utils/format";
import type { MenuItem } from "@/types/domain";

const DAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export default async function RestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireRole("customer");
  const supabase = await createClient();
  const address = await getDefaultAddress(ctx.userId);
  const [{ data: r }, feed, { data: cats }, { data: items }, { data: hours }, { data: promos }, { data: fav }, { data: reviews }, { data: foodCats }] = await Promise.all([
    supabase.from("restaurants").select("*").eq("id", id).maybeSingle(),
    getFeed({ lat: address?.lat, lng: address?.lng }),
    supabase.from("menu_categories").select("id,name").eq("restaurant_id", id).order("sort_order"),
    supabase.from("menu_items").select("*").eq("restaurant_id", id).order("sort_order"),
    supabase.from("restaurant_hours").select("*").eq("restaurant_id", id).not("day_of_week", "is", null).order("day_of_week"),
    supabase.from("promotions").select("id,title,description,kind,is_sponsored").eq("restaurant_id", id).eq("is_active", true).eq("approval_status", "approved"),
    supabase.from("customer_favorites").select("id").eq("restaurant_id", id).maybeSingle(),
    supabase.from("reviews").select("id,restaurant_rating,comment,created_at").eq("restaurant_id", id).eq("is_hidden", false).order("created_at", { ascending: false }).limit(5),
    supabase.from("food_categories").select("id,name_th"),
  ]);
  if (!r) notFound();
  const f = feed.find((x) => x.id === id);
  const open = f?.is_open_now ?? false;
  const menu = (items ?? []) as MenuItem[];
  const groups = [...(cats ?? []), { id: null as string | null, name: "เมนูอื่น ๆ" }]
    .map((c) => ({ ...c, items: menu.filter((m) => m.category_id === c.id) })).filter((g) => g.items.length);
  const typeNames = (foodCats ?? []).filter((c) => r.category_ids?.includes(c.id)).map((c) => c.name_th);

  return (
    <div className="pb-6">
      <div className="relative h-48 bg-gradient-to-br from-brand-light to-[#FFE0CC]">
        <Image src={r.cover_url || FOOD_PLACEHOLDER} alt={r.name} fill sizes="640px" className="object-contain p-4" priority />
        <div className="absolute inset-x-4 top-4 flex justify-between"><BackButton href="/customer" /><FavoriteButton target={{ restaurant_id: id }} initial={Boolean(fav)} /></div>
      </div>
      <div className="relative -mt-6 rounded-t-3xl bg-surface px-4 pt-5">
        <div className="flex items-start gap-2">
          <h1 className="flex-1 text-2xl font-bold">{r.name}</h1>
          <Badge tone={open ? "green" : "gray"}>{open ? "เปิดอยู่" : r.status === "temporarily_closed" ? "ปิดชั่วคราว" : "ปิดอยู่"}</Badge>
        </div>
        {r.description && <p className="mt-1 text-sm text-ink-muted">{r.description}</p>}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-xl bg-white p-2 shadow-card"><Star className="mx-auto h-4 w-4 fill-warn text-warn" /><b>{Number(r.rating_avg).toFixed(1)}</b> <span className="text-ink-muted">({r.rating_count})</span></div>
          <div className="rounded-xl bg-white p-2 shadow-card"><MapPin className="mx-auto h-4 w-4 text-brand" />{f?.distance_km != null ? km(f.distance_km) : "-"}</div>
          <div className="rounded-xl bg-white p-2 shadow-card"><Clock className="mx-auto h-4 w-4 text-brand" />ค่าส่ง {f?.delivery_fee != null ? baht(f.delivery_fee) : "-"}</div>
        </div>
        <div className="mt-3 space-y-1 text-sm text-ink-muted">
          <p className="flex gap-2"><MapPin className="h-4 w-4 shrink-0" />{r.address_line}</p>
          {r.phone && <p className="flex gap-2"><Phone className="h-4 w-4" />{r.phone}</p>}
          {typeNames.length > 0 && <p className="flex flex-wrap gap-1">{typeNames.map((t) => <Badge key={t}>{t}</Badge>)}</p>}
          {!!hours?.length && <p className="flex flex-wrap gap-x-3"><Clock className="h-4 w-4" />{hours.map((h) => <span key={h.id}>{DAYS[h.day_of_week]} {h.is_closed ? "ปิด" : `${h.open_time.slice(0, 5)}-${h.close_time.slice(0, 5)}`}</span>)}</p>}
        </div>
        {f && !f.deliverable && <p className="mt-3 rounded-xl bg-warn-light p-3 text-sm text-[#B7791F]">ร้านนี้อยู่นอกระยะจัดส่งของที่อยู่ปัจจุบัน</p>}
        {!!promos?.length && (
          <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
            {promos.map((p) => (
              <div key={p.id} className="flex shrink-0 items-center gap-2 rounded-xl border border-brand/20 bg-brand-light px-3 py-2 text-sm text-brand">
                {p.is_sponsored ? <Megaphone className="h-4 w-4" /> : <Tag className="h-4 w-4" />}<span className="font-medium">{p.title}</span>{p.is_sponsored && <Badge tone="blue">สนับสนุน</Badge>}
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 space-y-6">
          {groups.length === 0 && <EmptyState title="ร้านยังไม่มีเมนู" />}
          {groups.map((g) => (
            <section key={g.id ?? "other"}>
              <h2 className="mb-2 text-lg font-bold">{g.name}</h2>
              <div className="space-y-2.5">
                {g.items.map((m) => {
                  const soldOut = !m.is_available || (m.track_stock && (m.stock_qty ?? 0) <= 0);
                  return (
                    <Link key={m.id} href={soldOut || !open ? "#" : `/customer/food/${m.id}`} aria-disabled={soldOut || !open}
                      className={`flex gap-3 rounded-2xl border border-line bg-white p-2.5 shadow-card ${soldOut || !open ? "pointer-events-none opacity-60" : "hover:border-brand/40"}`}>
                      <div className="relative h-20 w-20 shrink-0 rounded-xl bg-brand-light"><Image src={m.image_url || FOOD_PLACEHOLDER} alt={m.name} fill sizes="80px" className="object-contain p-1" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{m.name}</p>
                        {m.description && <p className="line-clamp-2 text-xs text-ink-muted">{m.description}</p>}
                        <div className="mt-1 flex items-center justify-between"><span className="font-bold text-brand">{baht(m.price)}</span>{soldOut && <Badge tone="gray">หมด</Badge>}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {!!reviews?.length && (
          <section className="mt-8">
            <h2 className="mb-2 text-lg font-bold">รีวิวล่าสุด</h2>
            <div className="space-y-2">
              {reviews.map((rv) => (
                <div key={rv.id} className="rounded-2xl bg-white p-3 text-sm shadow-card">
                  <div className="flex items-center gap-1">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-4 w-4 ${i < rv.restaurant_rating ? "fill-warn text-warn" : "text-line"}`} />)}<span className="ml-auto text-xs text-ink-muted">{dateOnly(rv.created_at)}</span></div>
                  {rv.comment && <p className="mt-1">{rv.comment}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
      <CartBar restaurantId={id} />
    </div>
  );
}
