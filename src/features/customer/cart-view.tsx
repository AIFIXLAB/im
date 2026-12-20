"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { unitPrice, useCart } from "./cart";
import { validateCart } from "./actions";
import { FOOD_PLACEHOLDER } from "./category-icons";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/common/states";
import { PageHeader } from "@/components/common/page-header";
import { baht } from "@/lib/utils/format";

type Live = { id: string; name: string; price: number; is_available: boolean; track_stock: boolean; stock_qty: number | null;
  menu_options: { id: string; menu_option_values: { id: string; price_delta: number; is_available: boolean }[] }[] };

export function CartView() {
  const { cart, ready, setQty, clear, count, subtotal } = useCart();
  const [live, setLive] = useState<{ items: Live[]; open: boolean } | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!cart.restaurant_id || !cart.items.length) return;
    setChecking(true);
    validateCart(cart.restaurant_id, [...new Set(cart.items.map((i) => i.menu_item_id))])
      .then((r) => r.ok && setLive(r.data as { items: Live[]; open: boolean })).finally(() => setChecking(false));
  }, [cart.restaurant_id, cart.items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const problems = cart.items.map((i) => {
    const m = live?.items.find((x) => x.id === i.menu_item_id);
    if (!live) return null;
    if (!m || !m.is_available || (m.track_stock && (m.stock_qty ?? 0) < i.quantity)) return "เมนูนี้หมดหรือไม่มีแล้ว";
    const vals = m.menu_options.flatMap((o) => o.menu_option_values);
    if (i.options.some((o) => !vals.find((v) => v.id === o.id && v.is_available))) return "ตัวเลือกบางรายการไม่มีแล้ว";
    const nowPrice = Number(m.price) + i.options.reduce((s, o) => s + Number(vals.find((v) => v.id === o.id)?.price_delta ?? 0), 0);
    if (nowPrice !== unitPrice(i)) return `ราคาเปลี่ยนเป็น ${baht(nowPrice)} — ระบบจะคิดราคาปัจจุบัน`;
    return null;
  });
  const blocking = problems.some((p) => p && !p.startsWith("ราคา")) || (live && !live.open);

  if (!ready) return <div className="space-y-3 p-4"><Skeleton className="h-8 w-32" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
  if (!count) return (
    <div className="p-4"><PageHeader title="ตะกร้า" back="/customer" />
      <EmptyState icon={<ShoppingCart className="h-7 w-7" />} title="ตะกร้ายังว่างอยู่" description="เลือกอาหารจากร้านที่ชอบแล้วกลับมาที่นี่" action={<Link href="/customer"><Button>เลือกร้านอาหาร</Button></Link>} />
    </div>
  );
  return (
    <div className="p-4 pb-40">
      <PageHeader title="ตะกร้า" subtitle={cart.restaurant_name} back={`/customer/restaurant/${cart.restaurant_id}`}
        action={<button onClick={() => confirm("ล้างตะกร้าทั้งหมด?") && clear()} className="text-sm text-danger">ล้างตะกร้า</button>} />
      {live && !live.open && <p className="mb-3 flex gap-2 rounded-xl bg-danger-light p-3 text-sm text-danger"><AlertTriangle className="h-5 w-5" />ร้านปิดอยู่ ยังสั่งไม่ได้ในขณะนี้</p>}
      <div className="space-y-3">
        {cart.items.map((i, idx) => (
          <div key={i.key} className="rounded-2xl bg-white p-3 shadow-card">
            <div className="flex gap-3">
              <div className="relative h-16 w-16 shrink-0 rounded-xl bg-brand-light"><Image src={i.image_url || FOOD_PLACEHOLDER} alt="" fill sizes="64px" className="object-contain p-1" /></div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{i.name}</p>
                {i.options.length > 0 && <p className="text-xs text-ink-muted">{i.options.map((o) => o.value).join(", ")}</p>}
                {i.note && <p className="text-xs text-ink-muted">หมายเหตุ: {i.note}</p>}
                <p className="mt-1 font-semibold text-brand">{baht(unitPrice(i) * i.quantity)}</p>
              </div>
              <div className="flex flex-col items-end justify-between">
                <button aria-label="ลบรายการ" onClick={() => setQty(i.key, 0)} className="text-ink-soft hover:text-danger"><Trash2 className="h-5 w-5" /></button>
                <div className="flex items-center gap-1 rounded-lg border border-line">
                  <button aria-label="ลด" onClick={() => setQty(i.key, i.quantity - 1)} className="grid h-8 w-8 place-items-center text-brand"><Minus className="h-4 w-4" /></button>
                  <span className="w-5 text-center text-sm font-semibold">{i.quantity}</span>
                  <button aria-label="เพิ่ม" onClick={() => setQty(i.key, i.quantity + 1)} className="grid h-8 w-8 place-items-center text-brand"><Plus className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
            {problems[idx] && <p className="mt-2 rounded-lg bg-warn-light px-2 py-1 text-xs text-[#B7791F]">{problems[idx]}</p>}
          </div>
        ))}
      </div>
      <Link href={`/customer/restaurant/${cart.restaurant_id}`} className="mt-3 block text-center text-sm text-brand">+ เพิ่มเมนูอื่น</Link>
      <div className="safe-bottom fixed inset-x-0 bottom-[60px] z-30 border-t border-line bg-white p-3">
        <div className="mx-auto max-w-md md:max-w-2xl">
          <div className="mb-2 flex justify-between text-sm"><span className="text-ink-muted">ค่าอาหาร (ก่อนส่วนลด)</span><b>{baht(subtotal)}</b></div>
          <Link href={blocking ? "#" : "/customer/checkout"} aria-disabled={!!blocking}>
            <Button block size="lg" disabled={!!blocking} loading={checking}>{blocking ? "แก้ไขรายการก่อนสั่ง" : "ไปหน้าชำระเงิน"}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
