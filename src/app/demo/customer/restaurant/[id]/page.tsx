"use client";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronLeft, Minus, Plus, ShoppingBag } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { actions, canOrder, DemoError, type MenuItem } from "@/demo/engine";
import { CustomerTabs } from "@/demo/ui/customer-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/dialogs/dialog";
import { Input } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { baht } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const SIZES = [{ name: "ธรรมดา", add: 0 }, { name: "พิเศษ", add: 15 }];
const EXTRAS = [{ name: "เพิ่มไข่ดาว", add: 10 }, { name: "เพิ่มชีส", add: 15 }];

export default function DemoRestaurant() {
  const { id } = useParams<{ id: string }>();
  const { s, run } = useDemo();
  const r = s.restaurants.find((x) => x.id === id);
  const [pick, setPick] = useState<MenuItem | null>(null);
  if (!r) return <EmptyState title="ไม่พบร้าน" action={<Link href="/demo/customer" className="text-brand">กลับ</Link>} />;
  const open = canOrder(s, r);
  const count = s.cart.restaurantId === r.id ? s.cart.lines.reduce((t, l) => t + l.qty, 0) : 0;
  const sum = s.cart.restaurantId === r.id ? s.cart.lines.reduce((t, l) => t + l.unit * l.qty, 0) : 0;
  return (
    <div className="pb-36">
      <div className="relative -mx-3 -mt-4 h-44 bg-gradient-to-br from-brand-light to-[#FFE0CC]">
        <Image src={r.cover} alt={r.name} fill sizes="448px" className="object-contain p-4" />
        <Link href="/demo/customer" aria-label="ย้อนกลับ" className="absolute left-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white shadow-card"><ChevronLeft className="h-5 w-5" /></Link>
      </div>
      <div className="mt-3 flex items-start gap-2"><h1 className="flex-1 text-2xl font-bold">{r.name}</h1><Badge tone={open ? "green" : "gray"}>{open ? "เปิดอยู่" : "ปิด"}</Badge></div>
      <p className="text-sm text-ink-muted">{r.description}</p>
      {!open && <p className="mt-2 rounded-xl bg-warn-light p-3 text-sm">ร้านปิดอยู่ {r.sub.status === "expired" && "(สมาชิกหมดอายุ — ข้อมูลร้านยังอยู่ครบ)"} ยังสั่งไม่ได้</p>}
      <div className="mt-4 space-y-2.5">
        {r.items.map((m) => (
          <button key={m.id} disabled={!m.available || !open} onClick={() => setPick(m)}
            className="flex w-full gap-3 rounded-2xl border border-line bg-white p-2.5 text-left shadow-card disabled:opacity-50">
            <div className="relative h-20 w-20 shrink-0 rounded-xl bg-brand-light"><Image src={m.image} alt="" fill sizes="80px" className="object-contain p-1" /></div>
            <div className="flex-1"><p className="font-medium">{m.name}</p><p className="mt-1 font-bold text-brand">{baht(m.price)}</p>{!m.available && <Badge>หมด</Badge>}</div>
            {m.available && open && <span className="self-end rounded-full bg-brand p-1.5 text-white"><Plus className="h-4 w-4" /></span>}
          </button>
        ))}
      </div>
      {count > 0 && (
        <Link href="/demo/customer/cart" className="fixed inset-x-0 bottom-16 z-30 mx-auto flex h-14 max-w-md items-center gap-3 rounded-2xl bg-brand px-4 text-white shadow-float">
          <ShoppingBag className="h-5 w-5" /><span className="flex-1 font-semibold">ดูตะกร้า · {count} รายการ</span><b>{baht(sum)}</b>
        </Link>
      )}
      {pick && <ItemDialog item={pick} first={pick.id === r.items[0].id} onClose={() => setPick(null)} onAdd={(line, replace) => {
        try { run((d) => actions.addToCart(d, r.id, line, replace), "เพิ่มลงตะกร้าแล้ว"); setPick(null); return true; }
        catch (e) { return (e as DemoError).message === "OTHER_RESTAURANT" ? "OTHER" : false; }
      }} />}
      <CustomerTabs />
    </div>
  );
}

function ItemDialog({ item, first, onClose, onAdd }: { item: MenuItem; first: boolean; onClose: () => void;
  onAdd: (l: { menuId: string; name: string; unit: number; qty: number; options: string[]; note: string }, replace: boolean) => boolean | "OTHER" }) {
  const [size, setSize] = useState(0); const [extras, setExtras] = useState<number[]>([]); const [qty, setQty] = useState(1); const [note, setNote] = useState("");
  const [conflict, setConflict] = useState(false); const router = useRouter();
  const unit = item.price + (first ? SIZES[size].add + extras.reduce((t, i) => t + EXTRAS[i].add, 0) : 0);
  const line = { menuId: item.id, name: item.name, unit, qty, note, options: first ? [SIZES[size].name, ...extras.map((i) => EXTRAS[i].name)] : [] };
  const add = (replace: boolean) => { const r = onAdd(line, replace); if (r === "OTHER") setConflict(true); };
  return (
    <Dialog open onClose={onClose} title={item.name} footer={conflict
      ? <><Button variant="outline" block onClick={onClose}>ยกเลิก</Button><Button block onClick={() => { add(true); router.refresh(); }}>ล้างตะกร้าเดิมแล้วเพิ่ม</Button></>
      : <Button block size="lg" onClick={() => add(false)}>เพิ่มลงตะกร้า · {baht(unit * qty)}</Button>}>
      {conflict ? <p className="text-sm">ตะกร้ามีอาหารจากร้านอื่น สั่งได้ครั้งละ 1 ร้าน</p> : (
        <div className="space-y-3">
          {first && <>
            <p className="text-sm font-semibold">ขนาด <Badge tone="orange">จำเป็น</Badge></p>
            <div className="flex gap-2">{SIZES.map((x, i) => <button key={x.name} onClick={() => setSize(i)} className={cn("flex-1 rounded-xl border p-2 text-sm", size === i ? "border-brand bg-brand-light" : "border-line")}>{x.name}{x.add ? ` +${x.add}` : ""}</button>)}</div>
            <p className="text-sm font-semibold">เพิ่มเติม</p>
            {EXTRAS.map((x, i) => <label key={x.name} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#FF5A00]" checked={extras.includes(i)} onChange={(e) => setExtras(e.target.checked ? [...extras, i] : extras.filter((y) => y !== i))} />{x.name} +{x.add}</label>)}
          </>}
          <Input placeholder="หมายเหตุถึงร้าน เช่น ไม่ใส่ผัก" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
          <div className="flex items-center justify-center gap-4">
            <button aria-label="ลด" onClick={() => setQty(Math.max(1, qty - 1))} className="rounded-lg border border-line p-2 text-brand"><Minus className="h-4 w-4" /></button>
            <b className="w-6 text-center">{qty}</b>
            <button aria-label="เพิ่ม" onClick={() => setQty(Math.min(99, qty + 1))} className="rounded-lg border border-line p-2 text-brand"><Plus className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
