"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPin, Minus, Plus, QrCode, ShoppingCart } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { actions, distanceKm, riderFee } from "@/demo/engine";
import { CustomerTabs } from "@/demo/ui/customer-nav";
import { useAddress } from "@/demo/ui/parts";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { baht, km } from "@/lib/utils/format";

export default function DemoCart() {
  const { s } = useDemo(); const act = useAct(); const router = useRouter();
  const [note, setNote] = useState("");
  const r = s.restaurants.find((x) => x.id === s.cart.restaurantId);
  const addr = useAddress(s);
  if (!r || !s.cart.lines.length) return <div className="pb-20"><EmptyState icon={<ShoppingCart className="h-7 w-7" />} title="ตะกร้าว่าง" action={<Link href="/demo/customer"><Button>เลือกร้านอาหาร</Button></Link>} /><CustomerTabs /></div>;
  const subtotal = s.cart.lines.reduce((t, l) => t + l.unit * l.qty, 0);
  const discount = r.id === "r1" && subtotal >= 200 ? 20 : 0;
  const d = distanceKm(r.lat, r.lng, addr.lat, addr.lng);
  let fee: number | null = null; try { fee = riderFee(s, d); } catch { fee = null; }
  const pf = s.settings.providerFeePercent;
  const total = fee != null && pf ? Math.ceil((fee / (1 - pf / 100)) * 100) / 100 : fee;
  return (
    <div className="space-y-3 pb-48">
      <h1 className="text-xl font-bold">ตะกร้า · {r.name}</h1>
      {s.settings.maxItemsPerOrder != null && (() => { const n = s.cart.lines.reduce((t, l) => t + l.qty, 0), max = s.settings.maxItemsPerOrder; return (
        <p className={`rounded-xl p-2 text-xs ${n >= max ? "bg-warn-light" : "bg-surface text-ink-muted"}`}>{n}/{max} รายการ · 1 ออเดอร์ = 1 ร้าน 1 ไรเดอร์ สั่งได้ไม่เกิน {max} รายการ{n >= max && " — ถ้าต้องการเพิ่ม ยืนยันออเดอร์นี้ก่อนแล้วสั่งเป็นออเดอร์ใหม่"}</p>); })()}
      <Card><CardBody className="divide-y divide-line">
        {s.cart.lines.map((l) => (
          <div key={l.key} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1"><b>{l.name}</b>{l.options.length > 0 && <span className="block text-xs text-ink-muted">{l.options.join(", ")}</span>}{l.note && <span className="block text-xs text-ink-muted">หมายเหตุ: {l.note}</span>}</span>
            <button aria-label="ลด" onClick={() => act((x) => actions.setCartQty(x, l.key, l.qty - 1))} className="rounded border border-line p-1 text-brand"><Minus className="h-3 w-3" /></button>
            <span className="w-5 text-center">{l.qty}</span>
            <button aria-label="เพิ่ม" onClick={() => act((x) => actions.setCartQty(x, l.key, l.qty + 1))} className="rounded border border-line p-1 text-brand"><Plus className="h-3 w-3" /></button>
            <span className="w-16 text-right">{baht(l.unit * l.qty)}</span>
          </div>
        ))}
      </CardBody></Card>
      <Card><CardBody>
        <p className="mb-2 flex items-center gap-2 font-semibold"><MapPin className="h-5 w-5 text-brand" />ที่อยู่จัดส่ง</p>
        {s.addresses.map((a) => (
          <label key={a.id} className="flex gap-2 py-1 text-sm"><input type="radio" checked={a.id === s.selectedAddressId} onChange={() => act((x) => { x.selectedAddressId = a.id; })} className="accent-[#FF5A00]" /><span><b>{a.label}</b> {a.line}</span></label>
        ))}
        <p className="mt-1 text-xs text-ink-muted">ระยะทางประมาณ {km(d)}</p>
        <Textarea className="mt-2" placeholder="หมายเหตุถึงร้าน/ไรเดอร์" value={note} onChange={(e) => setNote(e.target.value)} />
      </CardBody></Card>
      <Card className="border-info/30 bg-info-light/60"><CardBody className="text-sm">
        <p className="flex items-center gap-2 font-semibold text-info"><QrCode className="h-5 w-5" />ชำระเงิน 2 ครั้งผ่าน QR (แอปธนาคาร)</p>
        <ol className="mt-1 list-decimal pl-5 text-ink-muted">
          <li>QR ค่าอาหาร <b className="text-ink">{baht(subtotal - discount)}</b> → ร้าน · สร้างเมื่อร้านรับออเดอร์และมีไรเดอร์รับงานแล้ว</li>
          <li>QR ค่าส่ง <b className="text-ink">{total != null ? baht(total, { decimals: true }) : "-"}</b> → ไรเดอร์ · สร้างเมื่อไรเดอร์ถึงจุดส่ง</li>
        </ol>
        <p className="mt-1 text-xs text-ink-muted">กดยืนยันตอนนี้ยังไม่มีการเรียกเก็บเงิน · ไม่ต้องเติม Wallet · ไม่มีค่าบริการแพลตฟอร์ม</p>
      </CardBody></Card>
      <div className="fixed inset-x-0 bottom-14 z-30 border-t border-line bg-white p-3">
        <div className="mx-auto max-w-md space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-ink-muted">ค่าอาหาร</span><span>{baht(subtotal)}</span></div>
          {discount > 0 && <div className="flex justify-between text-success"><span>โปรโมชั่นร้าน</span><span>-{baht(discount)}</span></div>}
          <div className="flex justify-between"><span className="text-ink-muted">ค่าส่ง (ไรเดอร์ได้เต็ม)</span><span>{fee != null ? baht(fee) : "-"}</span></div>
          {fee != null && total != null && total > fee && <div className="flex justify-between text-xs"><span className="text-ink-muted">ค่าธรรมเนียมธนาคาร (ไม่ใช่รายได้ IM)</span><span>{baht(total - fee, { decimals: true })}</span></div>}
          <div className="flex justify-between pb-1 text-base font-bold"><span>รวม</span><span className="text-brand">{baht(subtotal - discount + (fee ?? 0))}</span></div>
          <Button block size="lg" disabled={fee == null} onClick={() => { const id = act((x) => actions.placeOrder(x, note), "ส่งคำสั่งซื้อถึงร้านแล้ว"); if (id) router.push(`/demo/customer/orders/${id}`); }}>ยืนยันคำสั่งซื้อ</Button>
        </div>
      </div>
      <CustomerTabs />
    </div>
  );
}
