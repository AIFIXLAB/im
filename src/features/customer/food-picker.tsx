"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { useCart } from "./cart";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Dialog } from "@/components/dialogs/dialog";
import { useToast } from "@/components/ui/toast";
import { baht } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { MenuOption } from "@/types/domain";

export function FoodPicker({ restaurant, item, options, disabled, disabledReason }: {
  restaurant: { id: string; name: string }; item: { id: string; name: string; price: number; image_url: string | null };
  options: MenuOption[]; disabled?: boolean; disabledReason?: string;
}) {
  const [sel, setSel] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(options.map((o) => [o.id, o.is_required && o.max_select === 1 && o.menu_option_values[0] ? [o.menu_option_values[0].id] : []])));
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [conflict, setConflict] = useState(false);
  const { add } = useCart();
  const router = useRouter();
  const toast = useToast();

  const chosen = useMemo(() => options.flatMap((o) => o.menu_option_values.filter((v) => sel[o.id]?.includes(v.id))
    .map((v) => ({ id: v.id, option: o.name, value: v.name, price_delta: Number(v.price_delta) }))), [sel, options]);
  const unit = item.price + chosen.reduce((s, o) => s + o.price_delta, 0);
  const missing = options.find((o) => (sel[o.id]?.length ?? 0) < Math.max(o.min_select, o.is_required ? 1 : 0));

  const toggle = (o: MenuOption, vid: string) => setSel((s) => {
    const cur = s[o.id] ?? [];
    if (o.max_select === 1) return { ...s, [o.id]: cur.includes(vid) && !o.is_required ? [] : [vid] };
    if (cur.includes(vid)) return { ...s, [o.id]: cur.filter((x) => x !== vid) };
    if (cur.length >= o.max_select) { toast("error", `เลือกได้สูงสุด ${o.max_select} รายการ`); return s; }
    return { ...s, [o.id]: [...cur, vid] };
  });

  const submit = (replace = false) => {
    const res = add(restaurant, { menu_item_id: item.id, name: item.name, image_url: item.image_url, base_price: item.price, options: chosen, quantity: qty, note: note.trim().slice(0, 200) }, replace);
    if (res === "OTHER_RESTAURANT") { setConflict(true); return; }
    toast("success", "เพิ่มลงตะกร้าแล้ว");
    router.push(`/customer/restaurant/${restaurant.id}`);
  };

  return (
    <>
      <p className="mt-2 text-xl font-bold text-brand">{baht(item.price)}</p>
      <div className="mt-5 space-y-5">
        {options.map((o) => (
          <fieldset key={o.id} className="rounded-2xl bg-white p-4 shadow-card">
            <legend className="sr-only">{o.name}</legend>
            <div className="mb-2 flex items-center justify-between">
              <p className="font-semibold">{o.name}</p>
              <span className={cn("rounded-full px-2 py-0.5 text-xs", o.is_required ? "bg-brand-light text-brand" : "bg-surface text-ink-muted")}>
                {o.is_required ? "จำเป็น" : "ไม่บังคับ"}{o.max_select > 1 && ` · สูงสุด ${o.max_select}`}</span>
            </div>
            {o.menu_option_values.map((v) => {
              const on = sel[o.id]?.includes(v.id);
              return (
                <label key={v.id} className="flex cursor-pointer items-center gap-3 border-t border-line py-2.5 first:border-0">
                  <input type={o.max_select === 1 ? "radio" : "checkbox"} name={o.id} checked={!!on} onChange={() => toggle(o, v.id)} className="h-5 w-5 accent-[#FF5A00]" />
                  <span className="flex-1">{v.name}</span>{Number(v.price_delta) > 0 && <span className="text-sm text-ink-muted">+{baht(v.price_delta)}</span>}
                </label>
              );
            })}
          </fieldset>
        ))}
        <div className="rounded-2xl bg-white p-4 shadow-card">
          <p className="mb-2 font-semibold">หมายเหตุถึงร้าน</p>
          <Textarea value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ไม่ใส่ผัก แยกน้ำ" />
        </div>
      </div>
      <div className="safe-bottom fixed inset-x-0 bottom-[60px] z-30 border-t border-line bg-white p-3">
        <div className="mx-auto flex max-w-md items-center gap-3 md:max-w-2xl">
          <div className="flex items-center gap-2 rounded-xl border border-line p-1">
            <button aria-label="ลดจำนวน" onClick={() => setQty(Math.max(1, qty - 1))} className="grid h-9 w-9 place-items-center rounded-lg text-brand hover:bg-brand-light"><Minus className="h-4 w-4" /></button>
            <span className="w-6 text-center font-semibold tabular">{qty}</span>
            <button aria-label="เพิ่มจำนวน" onClick={() => setQty(Math.min(99, qty + 1))} className="grid h-9 w-9 place-items-center rounded-lg text-brand hover:bg-brand-light"><Plus className="h-4 w-4" /></button>
          </div>
          <Button block size="lg" disabled={disabled || !!missing} onClick={() => submit()}>
            {disabled ? disabledReason : missing ? `เลือก${missing.name}` : `เพิ่มลงตะกร้า · ${baht(unit * qty)}`}
          </Button>
        </div>
      </div>
      <Dialog open={conflict} onClose={() => setConflict(false)} title="เริ่มตะกร้าใหม่?"
        footer={<><Button variant="outline" block onClick={() => setConflict(false)}>ยกเลิก</Button><Button block onClick={() => { setConflict(false); submit(true); }}>ล้างตะกร้าและเพิ่ม</Button></>}>
        <p className="text-sm text-ink-muted">ตะกร้ามีอาหารจากร้านอื่นอยู่ สั่งได้ครั้งละ 1 ร้าน ต้องการล้างตะกร้าเดิมหรือไม่?</p>
      </Dialog>
    </>
  );
}
