import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/states";
import { RpcButton } from "@/components/common/rpc-button";
import { PromotionForms, PromotionToggle } from "@/features/merchant/promotion-forms";
import { baht, dateOnly, num } from "@/lib/utils/format";

export const metadata = { title: "โปรโมชั่น" };
const KIND: Record<string, string> = { menu_discount: "ลดราคาเมนู", order_discount: "ส่วนลดตามยอดซื้อ", bundle: "ชุดเมนู", timed_promo: "โปรตามช่วงเวลา",
  sponsored_listing: "ร้านแนะนำ (สนับสนุน)", banner: "แบนเนอร์ (สนับสนุน)", featured_area: "ร้านเด่นในพื้นที่ (สนับสนุน)" };
const COUPON: Record<string, string> = { food_percent: "ลดค่าอาหาร %", food_fixed: "ลดค่าอาหาร (บาท)", free_delivery: "ส่งฟรี", delivery_fixed: "ลดค่าส่ง (บาท)" };

export default async function Promotions() {
  const { restaurant: r } = await getMerchant({ need: "manage_menu" });
  const supabase = await createClient();
  const [{ data: promos }, { data: coupons }, { data: items }, { data: usage }] = await Promise.all([
    supabase.from("promotions").select("*").eq("restaurant_id", r.id).order("created_at", { ascending: false }),
    supabase.from("coupons").select("*").eq("restaurant_id", r.id).order("created_at", { ascending: false }),
    supabase.from("menu_items").select("id,name").eq("restaurant_id", r.id).order("name"),
    supabase.from("orders").select("id,order_no,coupon_id,delivery_discount,food_discount,placed_at,status").eq("restaurant_id", r.id).not("coupon_id", "is", null).order("placed_at", { ascending: false }).limit(50),
  ]);
  return (
    <div className="space-y-4">
      <PageHeader title="โปรโมชั่นและคูปอง" subtitle="ไรเดอร์ได้ค่ารอบเต็มเสมอ — ส่วนลดค่าส่งร้านเป็นผู้สนับสนุน" />
      <PromotionForms restaurantId={r.id} items={items ?? []} />
      <Card><CardHeader title="โปรโมชั่นของร้าน" /><CardBody>
        {!promos?.length ? <EmptyState title="ยังไม่มีโปรโมชั่น" /> : (
          <ul className="divide-y divide-line">{promos.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 py-3 text-sm">
              <span className="flex-1"><b>{p.title}</b><span className="block text-xs text-ink-muted">{KIND[p.kind]}{p.discount_value != null && ` · ${p.discount_type === "percent" ? `${p.discount_value}%` : baht(p.discount_value)}`}{p.min_order_amount && ` · ขั้นต่ำ ${baht(p.min_order_amount)}`}{p.ends_at && ` · ถึง ${dateOnly(p.ends_at)}`}</span></span>
              {p.is_sponsored && <Badge tone={p.approval_status === "approved" ? "blue" : p.approval_status === "pending" ? "yellow" : "red"}>{{ approved: "อนุมัติแล้ว", pending: "รออนุมัติ", rejected: "ไม่อนุมัติ" }[p.approval_status as string]}</Badge>}
              <PromotionToggle id={p.id} restaurantId={r.id} active={p.is_active} />
            </li>))}</ul>
        )}
      </CardBody></Card>
      <Card><CardHeader title="คูปอง" subtitle="ระบบบันทึกงบที่ใช้ จำนวนครั้ง และออเดอร์ที่ใช้คูปอง" /><CardBody>
        {!coupons?.length ? <EmptyState title="ยังไม่มีคูปอง" /> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-muted"><tr><th className="py-2">รหัส</th><th>ประเภท</th><th>ใช้แล้ว</th><th>งบที่ใช้</th><th>หมดเขต</th><th /></tr></thead>
            <tbody className="divide-y divide-line">{coupons.map((c) => (
              <tr key={c.id}><td className="py-2 font-mono font-semibold">{c.code}</td><td>{COUPON[c.coupon_type]}{c.coupon_type !== "free_delivery" && ` ${c.coupon_type === "food_percent" ? `${c.value}%` : baht(c.value)}`}</td>
                <td>{num(c.used_count)}{c.usage_limit && `/${num(c.usage_limit)}`}</td><td>{baht(c.budget_used)}{c.budget_total && ` / ${baht(c.budget_total)}`}</td><td>{c.ends_at ? dateOnly(c.ends_at) : "-"}</td>
                <td className="text-right"><RpcButton size="sm" variant={c.is_active ? "outline" : "secondary"} fn="merchant_toggle_coupon" args={{ p_coupon: c.id, p_active: !c.is_active }} revalidate="/merchant/promotions">{c.is_active ? "ปิด" : "เปิด"}</RpcButton></td></tr>))}</tbody>
          </table></div>
        )}
        {!!usage?.length && <>
          <p className="mb-1 mt-4 text-sm font-semibold">ออเดอร์ที่ใช้คูปอง (ล่าสุด)</p>
          <ul className="text-sm">{usage.map((u) => <li key={u.id} className="flex justify-between border-t border-line py-1.5"><span>#{u.order_no} · {coupons?.find((c) => c.id === u.coupon_id)?.code ?? "คูปองแพลตฟอร์ม"}</span><span>-{baht(Number(u.delivery_discount) + Number(u.food_discount))}</span></li>)}</ul>
        </>}
      </CardBody></Card>
    </div>
  );
}
