"use client";
import Image from "next/image";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { addOptionGroup, deleteMenuItem, deleteOptionGroup, saveMenuItem, toggleMenuAvailability, toggleOptionValue } from "./actions";
import { getBrowserClient } from "@/lib/supabase/client";
import { validateUpload } from "@/lib/validations/schemas";
import { FOOD_PLACEHOLDER } from "@/features/customer/category-icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/dialogs/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { useToast } from "@/components/ui/toast";
import { baht, num } from "@/lib/utils/format";
import type { MenuItem, MenuOption } from "@/types/domain";

type Item = MenuItem & { menu_options: MenuOption[] };

export function MenuManager({ restaurantId, userId, items, categories }: { restaurantId: string; userId: string; items: Item[]; categories: { id: string; name: string }[] }) {
  const [editing, setEditing] = useState<Partial<Item> | null>(null);
  const [optionsFor, setOptionsFor] = useState<Item | null>(null);
  const [filter, setFilter] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast(); const router = useRouter();
  const run = (p: Promise<{ ok: boolean; error?: string }>, msg?: string) => start(async () => { const r = await p; if (!r.ok) toast("error", r.error!); else { if (msg) toast("success", msg); router.refresh(); } });
  const shown = items.filter((i) => i.name.toLowerCase().includes(filter.toLowerCase()));
  return (
    <>
      <div className="mb-4 flex gap-2">
        <Input placeholder="ค้นหาเมนู" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <Button onClick={() => setEditing({ is_available: true, track_stock: false })}><Plus className="h-4 w-4" />เพิ่มเมนู</Button>
      </div>
      {!items.length ? <EmptyState title="ยังไม่มีเมนู" description="เพิ่มเมนูแรกของร้านเพื่อเริ่มรับออเดอร์" action={<Button onClick={() => setEditing({ is_available: true })}>เพิ่มเมนู</Button>} /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {shown.map((m) => (
            <div key={m.id} className="flex gap-3 rounded-2xl bg-white p-3 shadow-card">
              <div className="relative h-20 w-20 shrink-0 rounded-xl bg-brand-light"><Image src={m.image_url || FOOD_PLACEHOLDER} alt="" fill sizes="80px" className="object-contain p-1" /></div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{m.name}</p>
                <p className="text-sm font-bold text-brand">{baht(m.price)}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <Badge tone="gray">{categories.find((c) => c.id === m.category_id)?.name ?? "ไม่มีหมวด"}</Badge>
                  {m.menu_options.length > 0 && <Badge tone="blue">{m.menu_options.length} กลุ่มตัวเลือก</Badge>}
                  {m.track_stock && <Badge tone={(m.stock_qty ?? 0) > 0 ? "green" : "red"}>คงเหลือ {num(m.stock_qty)}</Badge>}
                  <Badge tone="gray">ขายแล้ว {num(m.sold_count)}</Badge>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#22A06B]" checked={m.is_available} disabled={pending}
                    onChange={(e) => run(toggleMenuAvailability(m.id, e.target.checked))} />{m.is_available ? "พร้อมขาย" : "ปิดขาย"}</label>
                  <span className="flex-1" />
                  <button className="text-sm text-info" onClick={() => setOptionsFor(m)}>ตัวเลือก</button>
                  <button aria-label="แก้ไข" onClick={() => setEditing(m)} className="text-ink-soft hover:text-brand"><Pencil className="h-4 w-4" /></button>
                  <button aria-label="ลบ" onClick={() => confirm(`ลบเมนู “${m.name}”? (ออเดอร์เก่ายังเก็บชื่อและราคาไว้)`) && run(deleteMenuItem(m.id), "ลบเมนูแล้ว")} className="text-ink-soft hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <ItemForm restaurantId={restaurantId} userId={userId} categories={categories} initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); router.refresh(); }} />}
      {optionsFor && <OptionsDialog item={items.find((i) => i.id === optionsFor.id) ?? optionsFor} onClose={() => setOptionsFor(null)} run={run} pending={pending} />}
    </>
  );
}

function ItemForm({ restaurantId, userId, categories, initial, onClose, onSaved }: { restaurantId: string; userId: string; categories: { id: string; name: string }[]; initial: Partial<Item>; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ name: initial.name ?? "", description: initial.description ?? "", price: String(initial.price ?? ""), category_id: initial.category_id ?? "",
    image_url: initial.image_url ?? "", is_available: initial.is_available ?? true, track_stock: initial.track_stock ?? false, stock_qty: String(initial.stock_qty ?? "") });
  const [pending, start] = useTransition(); const [uploading, setUploading] = useState(false); const toast = useToast();
  const upload = async (f?: File) => {
    if (!f) return; const err = validateUpload(f, "image"); if (err) { toast("error", err); return; }
    setUploading(true);
    const sb = getBrowserClient(); const path = `${userId}/menu/${Date.now()}.${f.name.split(".").pop()}`;
    const { error } = await sb.storage.from("media").upload(path, f, { contentType: f.type });
    setUploading(false);
    if (error) { toast("error", "อัปโหลดรูปไม่สำเร็จ"); return; }
    setV({ ...v, image_url: sb.storage.from("media").getPublicUrl(path).data.publicUrl });
  };
  const save = () => start(async () => {
    const r = await saveMenuItem({ id: initial.id, restaurant_id: restaurantId, name: v.name, description: v.description, price: v.price, category_id: v.category_id || null,
      image_url: v.image_url || null, is_available: v.is_available, track_stock: v.track_stock, stock_qty: v.track_stock ? v.stock_qty || 0 : null });
    if (!r.ok) toast("error", r.error); else { toast("success", "บันทึกเมนูแล้ว"); onSaved(); }
  });
  return (
    <Dialog open onClose={onClose} title={initial.id ? "แก้ไขเมนู" : "เพิ่มเมนู"} footer={<Button block loading={pending} disabled={uploading} onClick={save}>บันทึก</Button>}>
      <div className="space-y-3">
        <label className="relative flex h-36 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-surface">
          {v.image_url ? <Image src={v.image_url} alt="" fill sizes="400px" className="object-contain" /> : <span className="flex flex-col items-center text-sm text-ink-muted"><ImagePlus className="h-8 w-8" />{uploading ? "กำลังอัปโหลด..." : "เพิ่มรูปอาหาร (JPG/PNG/WebP ≤5MB)"}</span>}
          <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        <Field label="ชื่ออาหาร" required><Input value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="รายละเอียด"><Textarea value={v.description} maxLength={500} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="ราคา (บาท)" required><Input type="number" min={0} step="0.5" value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} /></Field>
          <Field label="หมวดหมู่"><Select value={v.category_id} onChange={(e) => setV({ ...v, category_id: e.target.value })}><option value="">ไม่มีหมวด</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#FF5A00]" checked={v.is_available} onChange={(e) => setV({ ...v, is_available: e.target.checked })} />พร้อมขาย</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#FF5A00]" checked={v.track_stock} onChange={(e) => setV({ ...v, track_stock: e.target.checked })} />ใช้ระบบสต็อก</label>
        {v.track_stock && <Field label="จำนวนคงเหลือ"><Input type="number" min={0} value={v.stock_qty} onChange={(e) => setV({ ...v, stock_qty: e.target.value })} /></Field>}
      </div>
    </Dialog>
  );
}

function OptionsDialog({ item, onClose, run, pending }: { item: Item; onClose: () => void; run: (p: Promise<{ ok: boolean; error?: string }>, msg?: string) => void; pending: boolean }) {
  const [g, setG] = useState({ name: "", is_required: false, max_select: "1", values: [{ name: "", price_delta: "0" }] });
  return (
    <Dialog open onClose={onClose} title={`ตัวเลือก: ${item.name}`}>
      <div className="space-y-3">
        {item.menu_options.length === 0 && <p className="text-sm text-ink-muted">ยังไม่มีตัวเลือก เช่น ขนาด เพิ่มไข่ ระดับความเผ็ด</p>}
        {item.menu_options.map((o) => (
          <div key={o.id} className="rounded-xl border border-line p-3">
            <div className="flex items-center gap-2"><b className="flex-1">{o.name}</b><Badge tone={o.is_required ? "orange" : "gray"}>{o.is_required ? "จำเป็น" : "ไม่บังคับ"} · เลือกได้ {o.max_select}</Badge>
              <button aria-label="ลบกลุ่ม" onClick={() => confirm("ลบกลุ่มตัวเลือกนี้?") && run(deleteOptionGroup(o.id))}><Trash2 className="h-4 w-4 text-danger" /></button></div>
            <ul className="mt-2 space-y-1 text-sm">{o.menu_option_values.map((v) => (
              <li key={v.id} className="flex items-center gap-2"><input type="checkbox" className="accent-[#22A06B]" checked={v.is_available} disabled={pending} onChange={(e) => run(toggleOptionValue(v.id, e.target.checked))} />
                <span className="flex-1">{v.name}</span><span className="text-ink-muted">+{baht(v.price_delta)}</span></li>))}</ul>
          </div>
        ))}
        <div className="rounded-xl bg-surface p-3">
          <p className="mb-2 font-medium">เพิ่มกลุ่มตัวเลือก</p>
          <Input placeholder="ชื่อกลุ่ม เช่น ขนาด" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
          <div className="mt-2 flex items-center gap-3 text-sm">
            <label className="flex items-center gap-1"><input type="checkbox" className="accent-[#FF5A00]" checked={g.is_required} onChange={(e) => setG({ ...g, is_required: e.target.checked })} />ต้องเลือก</label>
            <label className="flex items-center gap-1">เลือกได้สูงสุด<Input className="h-9 w-16" type="number" min={1} value={g.max_select} onChange={(e) => setG({ ...g, max_select: e.target.value })} /></label>
          </div>
          {g.values.map((v, i) => (
            <div key={i} className="mt-2 flex gap-2">
              <Input placeholder="ตัวเลือก เช่น พิเศษ" value={v.name} onChange={(e) => setG({ ...g, values: g.values.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
              <Input className="w-24" type="number" min={0} placeholder="+บาท" value={v.price_delta} onChange={(e) => setG({ ...g, values: g.values.map((x, j) => (j === i ? { ...x, price_delta: e.target.value } : x)) })} />
              {g.values.length > 1 && <button aria-label="ลบ" onClick={() => setG({ ...g, values: g.values.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></button>}
            </div>
          ))}
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setG({ ...g, values: [...g.values, { name: "", price_delta: "0" }] })}>+ ตัวเลือก</Button>
            <Button size="sm" loading={pending} disabled={!g.name.trim() || g.values.some((v) => !v.name.trim())}
              onClick={() => { run(addOptionGroup({ menu_item_id: item.id, ...g }), "เพิ่มตัวเลือกแล้ว"); setG({ name: "", is_required: false, max_select: "1", values: [{ name: "", price_delta: "0" }] }); }}>บันทึกกลุ่ม</Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
