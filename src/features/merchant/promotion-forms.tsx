"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createCoupon, savePromotion, togglePromotion } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

export function PromotionForms({ restaurantId, items }: { restaurantId: string; items: { id: string; name: string }[] }) {
  const [p, setP] = useState({ kind: "order_discount", title: "", discount_type: "fixed", discount_value: "", min_order_amount: "", menu_item_ids: [] as string[], ends_at: "" });
  const [c, setC] = useState({ code: "", coupon_type: "free_delivery", value: "", min_order_amount: "0", budget_total: "", usage_limit: "", ends_at: "" });
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const sponsored = ["sponsored_listing", "banner", "featured_area"].includes(p.kind);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, reset: () => void) => start(async () => { const r = await fn(); if (!r.ok) toast("error", r.error!); else { toast("success", ok); reset(); router.refresh(); } });
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">สร้างโปรโมชั่น</p>
        <Field label="ประเภท"><Select value={p.kind} onChange={(e) => setP({ ...p, kind: e.target.value })}>
          <option value="order_discount">ส่วนลดตามยอดซื้อ</option><option value="menu_discount">ลดราคาเมนู</option><option value="bundle">ซื้อเป็นชุด (แสดงผล)</option><option value="timed_promo">โปรตามช่วงเวลา</option>
          <option value="sponsored_listing">ซื้อพื้นที่: ร้านแนะนำ</option><option value="banner">ซื้อพื้นที่: แบนเนอร์</option><option value="featured_area">ซื้อพื้นที่: ร้านเด่นในพื้นที่</option></Select></Field>
        <Field label="ชื่อโปรโมชั่น" required><Input value={p.title} maxLength={120} onChange={(e) => setP({ ...p, title: e.target.value })} placeholder="เช่น ลด 20 บาท เมื่อสั่งครบ 200" /></Field>
        {!sponsored && <div className="grid grid-cols-2 gap-2">
          <Field label="ส่วนลดแบบ"><Select value={p.discount_type} onChange={(e) => setP({ ...p, discount_type: e.target.value })}><option value="fixed">บาท</option><option value="percent">%</option></Select></Field>
          <Field label="มูลค่า"><Input type="number" min={0} value={p.discount_value} onChange={(e) => setP({ ...p, discount_value: e.target.value })} /></Field>
        </div>}
        {p.kind === "order_discount" && <Field label="ยอดขั้นต่ำ (บาท)"><Input type="number" min={0} value={p.min_order_amount} onChange={(e) => setP({ ...p, min_order_amount: e.target.value })} /></Field>}
        {p.kind === "menu_discount" && <Field label="เมนูที่ร่วมรายการ"><Select multiple className="h-28" value={p.menu_item_ids} onChange={(e) => setP({ ...p, menu_item_ids: Array.from(e.target.selectedOptions).map((o) => o.value) })}>
          {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></Field>}
        <Field label="สิ้นสุด (ไม่บังคับ)"><Input type="date" value={p.ends_at} onChange={(e) => setP({ ...p, ends_at: e.target.value })} /></Field>
        {sponsored && <p className="rounded-lg bg-info-light p-2 text-xs text-info">พื้นที่สนับสนุนต้องผ่านการอนุมัติจาก IM และจะมีป้าย “สนับสนุน” ให้ลูกค้าเห็นชัดเจน ร้านที่ไม่ซื้อยังค้นหาเจอตามปกติ</p>}
        <Button block loading={pending} disabled={!p.title.trim()} onClick={() => run(() => savePromotion({ restaurant_id: restaurantId, ...p,
          discount_type: sponsored ? undefined : p.discount_type, discount_value: sponsored || !p.discount_value ? undefined : p.discount_value,
          min_order_amount: p.min_order_amount || undefined, menu_item_ids: p.menu_item_ids.length ? p.menu_item_ids : undefined }),
          sponsored ? "ส่งคำขอพื้นที่สนับสนุนแล้ว รอ IM อนุมัติ" : "สร้างโปรโมชั่นแล้ว", () => setP({ ...p, title: "", discount_value: "" }))}>บันทึกโปรโมชั่น</Button>
      </CardBody></Card>
      <Card><CardBody className="space-y-3">
        <p className="font-semibold">สร้างคูปอง</p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="รหัส" required><Input value={c.code} maxLength={20} onChange={(e) => setC({ ...c, code: e.target.value.toUpperCase() })} placeholder="FREESHIP" /></Field>
          <Field label="ประเภท"><Select value={c.coupon_type} onChange={(e) => setC({ ...c, coupon_type: e.target.value })}>
            <option value="free_delivery">ส่งฟรี (ร้านจ่ายค่าส่งแทน)</option><option value="delivery_fixed">ลดค่าส่ง (บาท)</option><option value="food_fixed">ลดค่าอาหาร (บาท)</option><option value="food_percent">ลดค่าอาหาร (%)</option></Select></Field>
        </div>
        {c.coupon_type !== "free_delivery" && <Field label="มูลค่า"><Input type="number" min={0} value={c.value} onChange={(e) => setC({ ...c, value: e.target.value })} /></Field>}
        <div className="grid grid-cols-2 gap-2">
          <Field label={`งบประมาณรวม (บาท)${c.coupon_type === "free_delivery" ? " *" : ""}`}><Input type="number" min={1} value={c.budget_total} onChange={(e) => setC({ ...c, budget_total: e.target.value })} /></Field>
          <Field label="จำนวนครั้งสูงสุด"><Input type="number" min={1} value={c.usage_limit} onChange={(e) => setC({ ...c, usage_limit: e.target.value })} /></Field>
          <Field label="ยอดขั้นต่ำ"><Input type="number" min={0} value={c.min_order_amount} onChange={(e) => setC({ ...c, min_order_amount: e.target.value })} /></Field>
          <Field label="หมดเขต"><Input type="date" value={c.ends_at} onChange={(e) => setC({ ...c, ends_at: e.target.value })} /></Field>
        </div>
        <p className="text-xs text-ink-muted">คูปองส่งฟรี: ร้านเป็นผู้จ่ายค่าส่งแทนลูกค้า (หักจากยอดโอนให้ร้าน) ไรเดอร์ยังได้ค่ารอบเต็ม</p>
        <Button block loading={pending} disabled={c.code.length < 4} onClick={() => run(() => createCoupon({ restaurant_id: restaurantId, ...c, value: c.value || 0,
          budget_total: c.budget_total || undefined, usage_limit: c.usage_limit || undefined }), "สร้างคูปองแล้ว", () => setC({ ...c, code: "" }))}>สร้างคูปอง</Button>
      </CardBody></Card>
    </div>
  );
}

export function PromotionToggle({ id, restaurantId, active }: { id: string; restaurantId: string; active: boolean }) {
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  return <Button size="sm" variant={active ? "outline" : "secondary"} loading={pending} onClick={() => start(async () => { const r = await togglePromotion(id, restaurantId, !active); r.ok ? router.refresh() : toast("error", r.error); })}>{active ? "ปิด" : "เปิด"}</Button>;
}
