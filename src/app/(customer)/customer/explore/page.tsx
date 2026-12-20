import Link from "next/link";
import { Search } from "lucide-react";
import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { getDefaultAddress, getFeed } from "@/features/customer/queries";
import { RestaurantCard } from "@/components/cards/restaurant-card";
import { EmptyState } from "@/components/common/states";
import { PageHeader } from "@/components/common/page-header";
import { Pagination } from "@/components/tables/pagination";
import { cn } from "@/lib/utils/cn";

export const metadata = { title: "ค้นหา" };
const PAGE = 15;

export default async function Explore({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ctx = await requireRole("customer");
  const supabase = await createClient();
  const address = await getDefaultAddress(ctx.userId);
  const [feed, { data: cats }] = await Promise.all([
    getFeed({ lat: address?.lat, lng: address?.lng, search: sp.q, category: sp.category }),
    supabase.from("food_categories").select("id,name_th").eq("is_active", true).order("sort_order"),
  ]);
  let list = feed;
  if (sp.open === "1") list = list.filter((r) => r.is_open_now);
  if (sp.promo === "1") list = list.filter((r) => r.has_promo);
  if (sp.maxfee) list = list.filter((r) => r.delivery_fee != null && r.delivery_fee <= Number(sp.maxfee));
  if (sp.sort === "popular") list = [...list].sort((a, b) => b.rating_count - a.rating_count);
  if (sp.sort === "rating") list = [...list].sort((a, b) => Number(b.rating_avg) - Number(a.rating_avg));
  const page = Math.max(1, Number(sp.page ?? 1));
  const shown = list.slice((page - 1) * PAGE, page * PAGE);

  const link = (patch: Record<string, string | undefined>) => {
    const merged: Record<string, string | undefined> = { ...sp, ...patch, page: undefined };
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/customer/explore?${p}`;
  };
  const chip = (label: string, active: boolean, href: string) => (
    <Link key={label} href={href} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-sm", active ? "border-brand bg-brand text-white" : "border-line bg-white text-ink")}>{label}</Link>
  );

  return (
    <div className="p-4">
      <PageHeader title="ค้นหาร้านและอาหาร" back="/customer" />
      <form action="/customer/explore" className="relative">
        {sp.category && <input type="hidden" name="category" value={sp.category} />}
        <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-ink-soft" />
        <input name="q" defaultValue={sp.q} placeholder="ค้นหาร้าน หรือ เมนู เช่น ข้าวผัด" className="h-12 w-full rounded-xl border border-line bg-white pl-11 pr-4 shadow-card focus:border-brand focus:outline-none" />
      </form>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
        {chip("ใกล้สุด", !sp.sort || sp.sort === "distance", link({ sort: "distance" }))}
        {chip("ยอดนิยม", sp.sort === "popular", link({ sort: "popular" }))}
        {chip("คะแนนสูง", sp.sort === "rating", link({ sort: "rating" }))}
        {chip("เปิดอยู่", sp.open === "1", link({ open: sp.open === "1" ? undefined : "1" }))}
        {chip("มีโปรโมชั่น", sp.promo === "1", link({ promo: sp.promo === "1" ? undefined : "1" }))}
        {chip("ค่าส่ง ≤ ฿30", sp.maxfee === "30", link({ maxfee: sp.maxfee === "30" ? undefined : "30" }))}
      </div>
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
        {chip("ทุกหมวด", !sp.category, link({ category: undefined }))}
        {(cats ?? []).map((c) => chip(c.name_th, sp.category === c.id, link({ category: c.id })))}
      </div>
      <p className="mt-4 text-sm text-ink-muted">พบ {list.length} ร้าน{sp.q && <> สำหรับ “{sp.q}”</>}</p>
      <div className="mt-2 space-y-3">
        {shown.length ? shown.map((r) => <RestaurantCard key={r.id} r={r} />)
          : <EmptyState title="ไม่พบร้านที่ตรงกับการค้นหา" description="ลองเปลี่ยนคำค้นหาหรือตัวกรอง" action={<Link href="/customer/explore" className="text-brand">ล้างตัวกรอง</Link>} />}
      </div>
      <Pagination page={page} total={list.length} pageSize={PAGE} href={(p) => `${link({})}&page=${p}`} />
    </div>
  );
}
